/**
 * Fusão pura (sem IO): visão (topologia + formas) × spans PyMuPDF (grafia exata).
 *
 * Modelos de visão localizam mal em pixels, então NÃO casamos por coordenada.
 * Em vez disso casamos por SIMILARIDADE TEXTUAL: cada rótulo lido pela visão é
 * comparado às frases-título extraídas da camada nativa do PDF e substituído
 * pela grafia literal mais próxima. Também unimos grafos de recortes (strips).
 */
import type { ImportEdge, ImportGraph, ImportNode } from "../types";
import type { PdfTextSpan } from "./pdf-pymupdf-spans";

interface Dims {
  width: number;
  height: number;
}

export interface FusionResult {
  graph: ImportGraph;
  correctedLabels: number;
  matchedNodes: number;
  candidates: number;
}

/** Ruído recorrente: cabeçalho do doc, citações, ícones, fragmentos de 1 char. */
function isNoiseText(t: string): boolean {
  return (
    /^documento interno$/i.test(t) ||
    /^\d+\.\d+\s*\|\s*v[\d.]+/i.test(t) ||
    /^["“]/.test(t) ||
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t) ||
    t.length <= 1
  );
}

export function fold(s: string): string {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function bigrams(s: string): Set<string> {
  const f = fold(s).replace(/ /g, "");
  const out = new Set<string>();
  for (let i = 0; i < f.length - 1; i++) out.add(f.slice(i, i + 2));
  return out;
}

/** Coeficiente de Dice sobre bigramas de caracteres (0..1). */
export function diceSimilarity(a: string, b: string): number {
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const g of A) if (B.has(g)) inter++;
  return (2 * inter) / (A.size + B.size);
}

/**
 * Frases-candidatas a título a partir dos spans: cada span curto isolado e cada
 * cluster 2D (banda superior do card). Os títulos limpos de 1 span casam exato.
 */
export function buildTitleCandidates(spans: PdfTextSpan[]): string[] {
  const eligible = spans.filter(
    (s) => !isNoiseText(s.text) && s.text.trim().length >= 3 && s.text.trim().length <= 72
  );
  const short = eligible.filter((s) => s.text.length <= 28);

  const overlapX = (a: PdfTextSpan, b: PdfTextSpan) =>
    !(a.x1 < b.x - 6 || b.x1 < a.x - 6);
  const near = (a: PdfTextSpan, b: PdfTextSpan) =>
    Math.min(Math.abs(a.y - b.y), Math.abs(a.y1 - b.y1)) <= 4 && overlapX(a, b);

  const clusters: PdfTextSpan[][] = [];
  for (const s of short) {
    const hit = clusters.find((c) => c.some((m) => near(m, s)));
    if (hit) hit.push(s);
    else clusters.push([s]);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < clusters.length && !changed; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        if (clusters[i].some((a) => clusters[j].some((b) => near(a, b)))) {
          clusters[i] = clusters[i].concat(clusters[j]);
          clusters.splice(j, 1);
          changed = true;
          break;
        }
      }
    }
  }

  const cands = new Set<string>();
  for (const s of eligible) {
    const t = s.text.trim();
    if (t.length >= 3 && t.length <= 72) cands.add(t);
  }
  for (const s of short) {
    const t = s.text.trim();
    if (t.length >= 3 && t.length <= 45) cands.add(t);
  }
  for (const c of clusters) {
    const minY = Math.min(...c.map((s) => s.y));
    const band = c.filter((s) => s.y - minY <= 5);
    const text = band
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map((s) => s.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (text.length >= 2 && text.length <= 55) cands.add(text);
  }
  return [...cands];
}

/** Rótulo de corpo de card / instrução interna — não é título de nó de fluxo. */
const INSTRUCTION_LABEL_RE =
  /\b(deve ser|deverá|cadastrad|contactar|urg\b|responsável:|sla\b|inanimad)/i;

/** Label parece texto descritivo dentro do card, não título do esqueleto. */
export function isContextualFlowLabel(label: string): boolean {
  const t = (label || "").trim();
  if (!t) return false;
  if (INSTRUCTION_LABEL_RE.test(t)) return true;
  if (t.length > 72) return true;
  if (/^["“]/.test(t)) return true;
  if (/^[•\-–—]\s/.test(t)) return true;
  return false;
}

/** Primeira palavra igual e candidato mais longo — truncamento típico da visão. */
function sharesTitlePrefix(vf: string, cf: string): boolean {
  if (cf.startsWith(vf) && cf.length > vf.length) return true;
  const vw = vf.split(" ").filter(Boolean);
  const cw = cf.split(" ").filter(Boolean);
  if (!vw.length || vw[0] !== cw[0]) return false;
  return cw.length > vw.length;
}

/**
 * Substituição segura: só corrige truncamento ou typo mínimo — nunca troca por
 * candidato semanticamente diferente (visão permanece fonte de verdade).
 */
export function shouldReplaceVisionLabel(
  visionLabel: string,
  candidate: string,
  score: number
): boolean {
  const v = visionLabel.trim();
  const c = candidate.trim();
  if (!v || !c || v === c) return false;
  const vf = fold(v);
  const cf = fold(c);
  if (sharesTitlePrefix(vf, cf) && c.length > v.length && c.length - v.length <= 60) {
    return score >= 0.4;
  }
  if (score >= 0.96 && Math.abs(c.length - v.length) <= 4) return true;
  return false;
}

/**
 * Corrige rótulos pela faixa superior do bbox (spans PDF em coordenadas de página).
 */
export function fuseLabelsByBbox(
  graph: ImportGraph,
  spans: PdfTextSpan[],
  imageScale: number
): FusionResult {
  if (!spans.length || imageScale <= 0) {
    return { graph, correctedLabels: 0, matchedNodes: 0, candidates: 0 };
  }

  let correctedLabels = 0;
  let matchedNodes = 0;

  const nodes = graph.nodes.map((node) => {
    if (!node.bbox) return node;
    const bx = node.bbox.x / imageScale;
    const by = node.bbox.y / imageScale;
    const bw = node.bbox.width / imageScale;
    const bh = node.bbox.height / imageScale;
    const titleBand = by + bh * 0.35;

    const inside = spans.filter((s) => {
      const cx = (s.x + s.x1) / 2;
      const cy = (s.y + s.y1) / 2;
      return cx >= bx - 2 && cx <= bx + bw + 2 && cy >= by - 2 && cy <= titleBand;
    });
    if (!inside.length) return node;

    const title = inside
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map((s) => s.text.trim())
      .filter((t) => t && !isNoiseText(t) && !isContextualFlowLabel(t))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);

    if (title.length < 2) return node;

    const vision = (node.label || "").trim();
    const canExtend =
      title.length > vision.length &&
      (vision.length === 0 || sharesTitlePrefix(fold(vision), fold(title)));

    if (canExtend || shouldReplaceVisionLabel(vision, title, diceSimilarity(vision, title))) {
      matchedNodes += 1;
      if (title !== vision) {
        correctedLabels += 1;
        return { ...node, label: title };
      }
    }
    return node;
  });

  return {
    graph: { ...graph, nodes },
    correctedLabels,
    matchedNodes,
    candidates: spans.length,
  };
}

/**
 * Corrige truncamentos óbvios dos rótulos da visão (ex.: "Acompanhamento de" → título completo).
 * Não substitui rótulos já legíveis por spans parecidos mas distintos.
 */
export function fuseLabelsByText(
  graph: ImportGraph,
  spans: PdfTextSpan[],
  opts: { threshold?: number } = {}
): FusionResult {
  void opts.threshold;
  const candidates = buildTitleCandidates(spans);
  if (!candidates.length) {
    return { graph, correctedLabels: 0, matchedNodes: 0, candidates: 0 };
  }

  let correctedLabels = 0;
  let matchedNodes = 0;

  const nodes = graph.nodes.map((node) => {
    const label = (node.label || "").trim();
    if (label.length < 2) return node;

    let best: string | null = null;
    let bestScore = 0;
    for (const c of candidates) {
      const score = diceSimilarity(label, c);
      if (
        score > bestScore + 0.02 ||
        (Math.abs(score - bestScore) <= 0.02 && best && c.length > best.length)
      ) {
        bestScore = Math.max(score, bestScore);
        best = c;
      }
    }

    if (best && shouldReplaceVisionLabel(label, best, bestScore)) {
      matchedNodes += 1;
      correctedLabels += 1;
      return { ...node, label: best };
    }
    return node;
  });

  return {
    graph: { ...graph, nodes },
    correctedLabels,
    matchedNodes,
    candidates: candidates.length,
  };
}

/**
 * Remove nós cujo rótulo é texto contextual de card e remapeia arestas (pula o nó fantasma).
 */
export function stripContextualFlowNodes(graph: ImportGraph): ImportGraph {
  const removeIds = new Set(
    graph.nodes
      .filter((n) => n.shape !== "rhombus" && isContextualFlowLabel(n.label || ""))
      .map((n) => n.id)
  );
  if (!removeIds.size) return graph;

  let edges = [...graph.edges];
  let changed = true;
  while (changed) {
    changed = false;
    const next: ImportEdge[] = [];
    const seen = new Set<string>();
    for (const e of edges) {
      let source = e.source;
      let target = e.target;
      while (removeIds.has(source)) {
        const bridge = edges.find((x) => x.source === source);
        if (!bridge) break;
        source = bridge.target;
      }
      while (removeIds.has(target)) {
        const bridge = edges.find((x) => x.target === target);
        if (!bridge) break;
        target = bridge.source;
      }
      if (removeIds.has(source) || removeIds.has(target)) continue;
      const key = `${source}->${target}:${e.label ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      next.push({ ...e, source, target });
      if (source !== e.source || target !== e.target) changed = true;
    }
    edges = next;
  }

  // Bypass simples: A→fantasma→B vira A→B
  const bypass: ImportEdge[] = [];
  const seenBypass = new Set<string>();
  for (const removed of removeIds) {
    const inEdges = graph.edges.filter((e) => e.target === removed);
    const outEdges = graph.edges.filter((e) => e.source === removed);
    for (const inn of inEdges) {
      for (const out of outEdges) {
        if (removeIds.has(inn.source) || removeIds.has(out.target)) continue;
        const key = `${inn.source}->${out.target}:${out.label ?? ""}`;
        if (seenBypass.has(key)) continue;
        seenBypass.add(key);
        bypass.push({
          id: `bypass-${bypass.length}`,
          source: inn.source,
          target: out.target,
          ...(out.label ? { label: out.label } : {}),
          ...(out.style ? { style: out.style } : {}),
        });
      }
    }
  }

  const mergedEdges = [...edges];
  const edgeKeys = new Set(edges.map((e) => `${e.source}->${e.target}`));
  for (const b of bypass) {
    const key = `${b.source}->${b.target}`;
    if (!edgeKeys.has(key)) {
      mergedEdges.push(b);
      edgeKeys.add(key);
    }
  }

  const nodes = graph.nodes.filter((n) => !removeIds.has(n.id));
  const keep = new Set(nodes.map((n) => n.id));
  return {
    ...graph,
    nodes,
    edges: mergedEdges.filter((e) => keep.has(e.source) && keep.has(e.target)),
  };
}

const norm = (s: string) => (s || "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Une grafos de recortes (strips). Os bbox já devem estar em px da imagem cheia.
 * Dedup por proximidade de centro OU igualdade de rótulo; remapeia as arestas.
 */
export function mergeStripGraphs(graphs: ImportGraph[], image: Dims): ImportGraph {
  const nodes: (ImportNode & { _cx: number; _cy: number })[] = [];
  const idMap = new Map<string, string>();

  for (let gi = 0; gi < graphs.length; gi++) {
    for (const n of graphs[gi].nodes) {
      const cx = n.bbox ? (n.bbox.x + n.bbox.width / 2) / (image.width || 1) : -1;
      const cy = n.bbox ? (n.bbox.y + n.bbox.height / 2) / (image.height || 1) : -1;
      const dup = nodes.find((m) => {
        const labelMatch =
          norm(m.label) !== "" && norm(m.label) === norm(n.label);
        if (cx < 0 || m._cx < 0) {
          // Sem bbox confiável: não deduplicar só por label (homônimos distintos).
          return false;
        }
        return labelMatch && Math.hypot(m._cx - cx, m._cy - cy) < 0.03;
      });
      const gid = `s${gi}_${n.id}`;
      if (dup) {
        idMap.set(gid, dup.id);
        continue;
      }
      const id = `m${nodes.length}`;
      idMap.set(gid, id);
      nodes.push({ ...n, id, _cx: cx, _cy: cy });
    }
  }

  const edges: ImportEdge[] = [];
  const seen = new Set<string>();
  for (let gi = 0; gi < graphs.length; gi++) {
    for (const e of graphs[gi].edges) {
      const source = idMap.get(`s${gi}_${e.source}`);
      const target = idMap.get(`s${gi}_${e.target}`);
      if (!source || !target || source === target) continue;
      const key = `${source}->${target}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const edge: ImportEdge = { id: `e${edges.length}`, source, target };
      if (e.label) edge.label = e.label;
      if (e.style) edge.style = e.style;
      edges.push(edge);
    }
  }

  const cleanNodes: ImportNode[] = nodes.map(({ _cx, _cy, ...n }) => {
    void _cx;
    void _cy;
    return n;
  });

  const method = graphs[0]?.method;
  return { nodes: cleanNodes, edges, ...(method ? { method } : {}) };
}

/**
 * Remove nós espúrios após a fusão: preserva losangos vazios (IMP-03), nós
 * conectados (mesmo com label curto ou stoplist) e descarta ícones desconectados.
 * Arestas que referenciam nós removidos são filtradas.
 */
export function dropSpuriousNodes(
  graph: ImportGraph,
  stoplist: string[] = []
): ImportGraph {
  const stop = new Set(stoplist.map((s) => fold(s)));
  const incident = new Set<string>();
  for (const e of graph.edges) {
    incident.add(e.source);
    incident.add(e.target);
  }

  const keep = new Set<string>();
  const nodes = graph.nodes.filter((n) => {
    const l = (n.label || "").trim();
    if (n.shape === "rhombus") {
      keep.add(n.id);
      return true;
    }
    if (incident.has(n.id)) {
      keep.add(n.id);
      return true;
    }
    if (l.length === 0) return false;
    if (stop.has(fold(l))) return false;
    keep.add(n.id);
    return true;
  });
  const edges = graph.edges.filter(
    (e) => keep.has(e.source) && keep.has(e.target)
  );
  return { ...graph, nodes, edges };
}
