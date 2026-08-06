import type { DiffHighlightKind } from "./version-diff-canvas";
import {
  type DiffChangeKind,
  type FlowchartDiff,
} from "@/lib/flowchart/diff-flowchart";
import type { FlowchartVersionSummary } from "@/types";

export function formatVersionOption(v: FlowchartVersionSummary): string {
  const date = new Date(v.approved_at ?? v.created_at).toLocaleDateString(
    "pt-BR"
  );
  const source = v.source_type ?? "ai";
  const superseded =
    v.status === "superseded" ? " · substituída" : "";
  const active = v.status === "approved" ? " — ativa" : "";
  return `v${v.version} · ${source} · ${date}${superseded}${active}`;
}

export function buildHighlightMaps(
  diff: FlowchartDiff,
  includeLayoutChanges: boolean
): {
  mapA: Map<string, DiffHighlightKind>;
  mapB: Map<string, DiffHighlightKind>;
} {
  const mapA = new Map<string, DiffHighlightKind>();
  const mapB = new Map<string, DiffHighlightKind>();

  for (const node of diff.nodes) {
    if (node.kind === "removed") {
      mapA.set(node.id, "removed");
    } else if (node.kind === "added") {
      mapB.set(node.id, "added");
    } else if (node.kind === "modified") {
      mapA.set(node.id, "changed");
      mapB.set(node.id, "changed");
    } else if (node.kind === "layout-only" && includeLayoutChanges) {
      mapA.set(node.id, "changed");
      mapB.set(node.id, "changed");
    }
  }

  return { mapA, mapB };
}

export function describeNodeChange(kind: DiffChangeKind, label: string): string {
  switch (kind) {
    case "added":
      return `Nó "${label}" adicionado`;
    case "removed":
      return `Nó "${label}" removido`;
    case "modified":
      return `Nó "${label}" alterado`;
    case "layout-only":
      return `Nó "${label}" reposicionado`;
  }
}

export function describeEdgeChange(
  kind: DiffChangeKind,
  source: string,
  target: string,
  label: string
): string {
  const edgeLabel = label ? ` "${label}"` : "";
  switch (kind) {
    case "added":
      return `Conexão${edgeLabel} (${source} → ${target}) adicionada`;
    case "removed":
      return `Conexão${edgeLabel} (${source} → ${target}) removida`;
    case "modified":
      return `Conexão${edgeLabel} (${source} → ${target}) alterada`;
    case "layout-only":
      return `Conexão${edgeLabel} (${source} → ${target}) reposicionada`;
  }
}

export function isDiffEmpty(
  diff: FlowchartDiff,
  includeLayoutChanges: boolean
): boolean {
  const { added, removed, modified, layoutOnly } = diff.summary;
  const layout = includeLayoutChanges ? layoutOnly : 0;
  return added + removed + modified + layout === 0;
}
