import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { getCurrentFlowchart } from "@/lib/db/flowchart-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Exportação server-side. Formatos suportados aqui:
 *  - `mmd` (texto Mermaid)
 *  - `md`  (Markdown com mermaid + sistemas + resumo)
 *
 * Os formatos `svg` e `png` são gerados client-side via mermaid.render
 * (ver export-menu.tsx), porque dependem do DOM.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const url = new URL(req.url);
    const format = (url.searchParams.get("format") ?? "mmd").toLowerCase();

    const current = await getCurrentFlowchart(id);
    if (!current || !current.mermaid_definition) {
      return NextResponse.json(
        { error: "Fluxograma não está aprovado ou não possui mermaid." },
        { status: 404 }
      );
    }

    if (format === "mmd") {
      return new NextResponse(current.mermaid_definition, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="flowchart-${id}-v${current.version}.mmd"`,
        },
      });
    }

    if (format === "md") {
      const md = buildMarkdown(current);
      return new NextResponse(md, {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="flowchart-${id}-v${current.version}.md"`,
        },
      });
    }

    return NextResponse.json(
      { error: `Formato não suportado server-side: ${format}` },
      { status: 400 }
    );
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

function buildMarkdown(current: {
  version: number;
  mermaid_definition: string | null;
  systems: string[];
  consolidated_input: { description: string; actors: string[]; triggers?: string[] };
  approved_at: string | null;
}): string {
  const lines: string[] = [];
  lines.push(`# Fluxograma AS-IS — versão ${current.version}`);
  if (current.approved_at) {
    lines.push(`> Aprovado em ${current.approved_at}`);
  }
  lines.push("");
  lines.push("## Descrição consolidada");
  lines.push(current.consolidated_input.description || "_(vazia)_");
  lines.push("");
  if (current.consolidated_input.actors.length) {
    lines.push("## Atores");
    for (const a of current.consolidated_input.actors) lines.push(`- ${a}`);
    lines.push("");
  }
  if (current.systems.length) {
    lines.push("## Sistemas");
    for (const s of current.systems) lines.push(`- ${s}`);
    lines.push("");
  }
  if (current.consolidated_input.triggers?.length) {
    lines.push("## Gatilhos");
    for (const t of current.consolidated_input.triggers) lines.push(`- ${t}`);
    lines.push("");
  }
  lines.push("## Fluxograma (Mermaid)");
  lines.push("");
  lines.push("```mermaid");
  lines.push(current.mermaid_definition ?? "");
  lines.push("```");
  return lines.join("\n");
}
