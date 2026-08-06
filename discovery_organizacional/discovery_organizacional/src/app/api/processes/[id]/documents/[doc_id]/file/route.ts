import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import { getProcessDocumentById } from "@/lib/db/documents-queries";
import { downloadObject } from "@/lib/storage/object-storage";
import { getPresignedDownloadUrl } from "@/lib/storage/s3-client";
import { getPresignExpiresSeconds } from "@/lib/storage/s3-env";
import { isFilesystemBackend } from "@/lib/storage/storage-env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function contentDispositionAttachment(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7E]/g, "_");
  const encoded = encodeURIComponent(fileName);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

/** GET /api/processes/[id]/documents/[doc_id]/file — download (stream ou presigned) */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; doc_id: string }> }
) {
  try {
    const { id, doc_id } = await params;
    const user = await requireAuth(req, {
      roles: ["admin", "analista", "respondente"],
    });
    await assertProcessAccess(user.userId, id, user.role);

    const doc = await getProcessDocumentById(id, doc_id);
    if (!doc) {
      return NextResponse.json(
        { error: "Documento não encontrado" },
        { status: 404 }
      );
    }

    if (!doc.file_key) {
      return NextResponse.json(
        { error: "Arquivo original indisponível" },
        { status: 422 }
      );
    }

    if (isFilesystemBackend()) {
      const buffer = await downloadObject(doc.file_key);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": doc.mime_type || "application/octet-stream",
          "Content-Disposition": contentDispositionAttachment(doc.file_name),
          "Content-Length": String(buffer.length),
        },
      });
    }

    const expiresIn = getPresignExpiresSeconds();
    const url = await getPresignedDownloadUrl(doc.file_key, expiresIn);
    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    return NextResponse.json({ url, expiresAt });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
