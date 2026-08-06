/**
 * Converte `ReactFlowJson` de volta para Mermaid `flowchart LR`.
 *
 * Limitação v2.0: subprocessos exportam como `[[label]]` flat — não inclui
 * `richtextContent` nem hierarquia `parentNode` (filhos aparecem como nós de topo).
 *
 * O Mermaid resultante segue convenções BPM (`((..))`, `[..]`, `{..?}`,
 * `[/../]`, `[(..)]`, `[[..]]`) para que continue compatível com:
 *  - Export `.mmd` / `.md`
 *  - Agent 4 (Approver) que opera em texto Mermaid
 *  - Visualização legada
 *
 * Atenção: IDs no Mermaid devem ser snake_case sem acentos. Se o
 * `ReactFlowNode.id` tiver caracteres inválidos, é normalizado.
 */
import { sanitizeMermaid, validateMermaidLR } from "@/lib/mermaid-bpm";
import type { FlowNodeType, ReactFlowJson, ReactFlowNode } from "@/types";

const ID_INVALID_RE = /[^a-zA-Z0-9_]/g;

function normalizeId(raw: string, used: Set<string>): string {
  let id = raw.replace(ID_INVALID_RE, "_");
  if (!/^[a-zA-Z_]/.test(id)) id = `n_${id}`;
  const base = id;
  let i = 1;
  while (used.has(id)) {
    id = `${base}_${i++}`;
  }
  used.add(id);
  return id;
}

function escapeLabel(label: string): string {
  return label.replace(/"/g, "\\\"").replace(/\n/g, " ").trim();
}

function renderNode(type: FlowNodeType, label: string): string {
  const safe = escapeLabel(label);
  switch (type) {
    case "start":
    case "end":
      return `((${safe}))`;
    case "decision":
      return `{${safe.endsWith("?") ? safe : `${safe}?`}}`;
    case "subprocess":
      return `[[${safe}]]`;
    case "system":
      return `[/${safe}/]`;
    case "data":
      return `[(${safe})]`;
    case "denseCard":
    case "action":
      return `[${safe}]`;
    case "lane":
      // Lanes não viram nós Mermaid (Mermaid LR não tem swim lanes nativas).
      return "";
    default: {
      const exhaustive: never = type;
      void exhaustive;
      return `[${safe}]`;
    }
  }
}

/**
 * classDef compartilhado com o React Flow (Feature 02.04).
 * Mantém Mermaid exportado visualmente consistente com o editor.
 */
const CLASS_DEFS = [
  "classDef start fill:#166534,stroke:#22c55e,color:#fff",
  "classDef end fill:#7f1d1d,stroke:#f87171,color:#fff",
  "classDef action fill:#1e3a8a,stroke:#60a5fa,color:#fff",
  "classDef decision fill:#78350f,stroke:#f59e0b,color:#fff",
  "classDef subprocess fill:#581c87,stroke:#c084fc,color:#fff",
  "classDef system fill:#134e4a,stroke:#2dd4bf,color:#fff",
  "classDef data fill:#713f12,stroke:#fbbf24,color:#fff",
] as const;

export function reactFlowToMermaid(json: ReactFlowJson): string {
  if (!json.nodes.length) {
    // Sempre devolve algo válido — Agent 4 espera input válido.
    return "flowchart LR\n  empty[Sem nós]";
  }

  const usedIds = new Set<string>();
  const idMap = new Map<string, string>();
  const lines: string[] = ["flowchart LR"];
  const groups = new Map<string, string[]>();

  const nonLaneNodes = json.nodes.filter((n) => n.type !== "lane");
  for (const node of nonLaneNodes) {
    const normalized = normalizeId(node.id, usedIds);
    idMap.set(node.id, normalized);
    const rendered = renderNode(node.type, node.data.label);
    if (!rendered) continue;
    lines.push(`  ${normalized}${rendered}`);
    const cls = node.type === "denseCard" ? "action" : node.type;
    if (!groups.has(cls)) groups.set(cls, []);
    groups.get(cls)!.push(normalized);
  }

  for (const edge of json.edges) {
    const from = idMap.get(edge.source);
    const to = idMap.get(edge.target);
    if (!from || !to) continue;

    const arrow = edge.data.kind === "exception" ? "-.->" : "-->";
    const labelPart = edge.label ? `|${escapeLabel(edge.label)}|` : "";
    lines.push(`  ${from} ${arrow}${labelPart} ${to}`);
  }

  // Emite classDefs + class assignments no final.
  if (groups.size > 0) {
    lines.push("");
    for (const cd of CLASS_DEFS) lines.push(`  ${cd}`);
    for (const [cls, ids] of groups) {
      if (!ids.length) continue;
      lines.push(`  class ${ids.join(",")} ${cls}`);
    }
  }

  const text = sanitizeMermaid(lines.join("\n"));
  // Garante saída válida; se não for, devolve fallback mínimo.
  const v = validateMermaidLR(text);
  if (!v.ok) {
    return "flowchart LR\n  empty[Sem nós]";
  }
  return text;
}

/** Helper para uso externo — devolve apenas IDs de nós do JSON. */
export function getNodeIds(json: ReactFlowJson): string[] {
  return json.nodes.map((n: ReactFlowNode) => n.id);
}
