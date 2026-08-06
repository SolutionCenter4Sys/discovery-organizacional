import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { listUsers, updateUserRole, type UserRole } from "@/lib/db/users-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_ROLES: UserRole[] = ["admin", "analista", "respondente"];

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin"] });
    const users = await listUsers();
    return NextResponse.json(users);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAuth(req, { roles: ["admin"] });
    const body = (await req.json().catch(() => null)) as {
      userId?: string;
      role?: string;
    } | null;
    const userId = body?.userId?.trim();
    const role = body?.role as UserRole | undefined;

    if (!userId || !role || !VALID_ROLES.includes(role)) {
      return NextResponse.json(
        { error: "Informe userId e role válidos." },
        { status: 400 }
      );
    }

    const updated = await updateUserRole(userId, role);
    if (!updated) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    return NextResponse.json({
      id: updated.id,
      email: updated.email,
      role: updated.role,
      created_at: updated.created_at,
    });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
