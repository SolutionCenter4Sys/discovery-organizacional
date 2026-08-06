import type { ProcessModel, ProcessModelElement } from "./types";

const CLASS_DEFS = `
classDef start fill:#166534,stroke:#22c55e,color:#fff
classDef end fill:#7f1d1d,stroke:#f87171,color:#fff
classDef action fill:#1e3a5f,stroke:#3b82f6,color:#fff
classDef decision fill:#713f12,stroke:#f59e0b,color:#fff
classDef system fill:#312e81,stroke:#818cf8,color:#fff
classDef subprocess fill:#134e4a,stroke:#2dd4bf,color:#fff
`.trim();

function mermaidShape(el: ProcessModelElement): string {
  switch (el.kind) {
    case "start_event":
    case "wait_event":
      return `${el.id}((${escapeLabel(el.label)}))`;
    case "end_event":
      return `${el.id}((${escapeLabel(el.label)}))`;
    case "activity":
      return `${el.id}[${escapeLabel(el.label)}]`;
    case "subprocess":
      return `${el.id}[[${escapeLabel(el.label)}]]`;
    case "gateway_exclusive":
      return `${el.id}{${escapeLabel(el.label)}}`;
    case "system_task":
      return `${el.id}[/${escapeLabel(el.system ?? el.label)}/]`;
    default: {
      const _exhaustive: never = el.kind;
      void _exhaustive;
      return `${el.id}[${escapeLabel(el.label)}]`;
    }
  }
}

function escapeLabel(label: string): string {
  return label.replace(/"/g, "'").replace(/\[/g, "(").replace(/\]/g, ")");
}

function flowClass(el: ProcessModelElement): string {
  switch (el.kind) {
    case "start_event":
    case "wait_event":
      return "start";
    case "end_event":
      return "end";
    case "activity":
      return "action";
    case "gateway_exclusive":
      return "decision";
    case "system_task":
      return "system";
    case "subprocess":
      return "subprocess";
    default: {
      const _exhaustive: never = el.kind;
      void _exhaustive;
      return "action";
    }
  }
}

/** Emite Mermaid LR determinístico a partir da IR tipada. */
export function processModelToMermaid(model: ProcessModel): string {
  const lines: string[] = ["flowchart LR"];

  for (const el of model.elements) {
    lines.push(`  ${mermaidShape(el)}`);
  }

  for (const edge of model.edges) {
    const arrow = edge.exceptional ? "-.->" : "-->";
    const label = edge.label?.trim()
      ? `|${escapeLabel(edge.label)}|`
      : "";
    lines.push(`  ${edge.from} ${arrow}${label} ${edge.to}`);
  }

  lines.push("");
  lines.push(CLASS_DEFS);

  const byClass = new Map<string, string[]>();
  for (const el of model.elements) {
    const cls = flowClass(el);
    const list = byClass.get(cls) ?? [];
    list.push(el.id);
    byClass.set(cls, list);
  }

  for (const [cls, ids] of byClass) {
    if (ids.length > 0) {
      lines.push(`class ${ids.join(",")} ${cls}`);
    }
  }

  return lines.join("\n");
}
