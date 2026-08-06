/**
 * Runner standalone (Node puro) da fusão visão×texto para iterar no prompt/lógica
 * sem o atrito do vitest+alias em caminho com acento.
 *
 *   node scripts/golden-fusion.mjs "C:\\...\\003 Negócios (1).pdf"
 *
 * DIVERGÊNCIAS vs PIPELINE DE PRODUÇÃO:
 * 1. Pipeline próprio strips/single — não usa extractGraphFromPdfFusion de pdf-fusion.ts
 * 2. Saída em .planning/golden-output.json, não em __fixtures__/
 * 3. Limpeza própria de nós espúrios (stop-set local) em vez de validate-topology + normalizer
 * 4. Ainda sem annotations[]
 * 5. Usa a mesma lib pdf-to-img da produção
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { pdf } from "pdf-to-img";
import OpenAI from "openai";

const ROOT = process.cwd();
const MODEL = "gpt-4o";
const RASTER_SCALE = 5;

function loadEnvKey(key) {
  if (process.env[key]) return;
  const p = join(ROOT, ".env");
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && m[1] === key) {
      let v = m[2].trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      process.env[key] = v;
      return;
    }
  }
}

function pngDims(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

async function rasterize(buffer, scale) {
  const dataUrl = `data:application/pdf;base64,${buffer.toString("base64")}`;
  const doc = await pdf(dataUrl, { scale });
  const png = await doc.getPage(1);
  return { png, pageCount: doc.length };
}

function runPython(script, args, buffer) {
  const res = spawnSync("python", [join(ROOT, "scripts", script), ...args], {
    input: buffer.toString("base64"),
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, PYTHONIOENCODING: "utf-8" },
  });
  if (res.status) console.error(`${script} stderr:`, res.stderr?.slice(0, 300));
  try {
    return JSON.parse(res.stdout);
  } catch {
    return { ok: false, error: "parse fail", raw: res.stdout?.slice(0, 200) };
  }
}

const extractSpans = (buffer) => runPython("pdf-extract-spans.py", [], buffer);
const renderStrips = (buffer, scale, nstrips, overlap) =>
  runPython("pdf-render-strips.py", [String(scale), String(nstrips), String(overlap)], buffer);

async function visionExtract(client, pngB64, regionNote) {
  const completion = await client.chat.completions.create({
    model: MODEL,
    temperature: 0.1,
    max_tokens: 8000,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          { type: "image_url", image_url: { url: `data:image/png;base64,${pngB64}`, detail: "high" } },
          { type: "text", text: `Extraia o esqueleto do fluxo BPMN deste diagrama conforme as regras.${regionNote ?? ""}` },
        ],
      },
    ],
  });
  const raw = completion.choices[0]?.message?.content || "{}";
  try {
    const g = JSON.parse(raw);
    g.nodes = g.nodes || [];
    g.edges = g.edges || [];
    return g;
  } catch {
    return { nodes: [], edges: [] };
  }
}

/** Une grafos de strips (bbox já em px da imagem cheia). Dedup por centro+label. */
function mergeStripGraphs(graphs, image) {
  const nodes = [];
  const idMap = {};
  const norm = (s) => (s || "").toLowerCase().replace(/\s+/g, " ").trim();
  for (let gi = 0; gi < graphs.length; gi++) {
    for (const n of graphs[gi].nodes) {
      if (!n.bbox) continue;
      const cx = (n.bbox.x + n.bbox.width / 2) / image.width;
      const cy = (n.bbox.y + n.bbox.height / 2) / image.height;
      const dup = nodes.find((m) => {
        const labelMatch =
          norm(m.label) !== "" && norm(m.label) === norm(n.label);
        if (cx >= 0) {
          return labelMatch && Math.hypot(m._cx - cx, m._cy - cy) < 0.03;
        }
        return labelMatch;
      });
      const gid = `s${gi}_${n.id}`;
      if (dup) {
        idMap[gid] = dup.id;
        continue;
      }
      const id = `m${nodes.length}`;
      idMap[gid] = id;
      nodes.push({ id, label: n.label, type: n.type || n.shape, bbox: n.bbox, _cx: cx, _cy: cy });
    }
  }
  const edges = [];
  const seen = new Set();
  for (let gi = 0; gi < graphs.length; gi++) {
    for (const e of graphs[gi].edges) {
      const s = idMap[`s${gi}_${e.source}`];
      const t = idMap[`s${gi}_${e.target}`];
      if (!s || !t || s === t) continue;
      const key = `${s}->${t}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ id: `e${edges.length}`, source: s, target: t, label: e.label ?? null });
    }
  }
  for (const n of nodes) {
    delete n._cx;
    delete n._cy;
  }
  return { nodes, edges };
}

const SYSTEM_PROMPT = `Você é um extrator de ESQUELETO de fluxo BPMN a partir de uma imagem de diagrama (estilo Miro, fluxo horizontal com raias/fases).

O diagrama é DENSO: cada card de tarefa tem um TÍTULO curto no topo e, abaixo, muito texto descritivo (citações de autores famosos, bullets, SLAs, métricas). Você deve extrair APENAS o esqueleto do fluxo, NÃO o texto descritivo.

Identifique e retorne:
- NÓS do fluxo, cada um com:
  - id único (n1, n2, ...)
  - label = APENAS o título curto do card/forma (ex.: "Account Plan", "Qualificação", "Account Review", "Gerar uma proposta?"). NUNCA inclua citações, nomes de autores, bullets ou descrições.
  - type: "event" (círculos de início/fim, normalmente verdes), "gateway" (losango/diamante de decisão, ex.: "Gerar uma proposta?", ramo Não/Sim), ou "task" (cards de etapa/ação).
  - bbox em PIXELS da imagem (x, y do canto superior-esquerdo, width, height), o mais justo possível à forma. A bbox é usada para casar o nó com o texto nativo do PDF — capriche.
- ARESTAS direcionadas (setas), cada uma com id, source, target, e label da seta se houver (ex.: "Não", "Sim"), senão null.

Tipos (classifique pela FORMA/cor visual, não pelo texto):
- "event": círculos/elipses (normalmente verdes), início/fim e marcos como "Account Plan", "Account Review", "Upselling", "Crosselling".
- "gateway": SOMENTE losangos/diamantes de decisão (ex.: "Gerar uma proposta?", a decisão de Qualificação com ramos "Não"/"Sim"). Se não for losango, NÃO é gateway.
- "task": retângulos/cards de etapa.

Regras:
- Capture TODOS os cards distintos, mesmo parecidos: há TRÊS fluxos separados — "Fluxo de prospecção institucional", "Fluxo de prospecção técnica" e "Fluxo de entendimento oportunidade". Não os colapse em um.
- Capture a decisão de Qualificação (losango) com ramos "Não" (→ Ações de Plano de Conta) e "Sim" (→ Fluxo de Relacionamento).
- "Fluxo de Relacionamento" é uma task, não um gateway.
- Siga as setas reais; não invente ligações. Capture ramificações (Não/Sim) e loops (Upselling/Crosselling retornando ao ciclo).
- Ignore completamente: citações entre aspas, nomes de autores, listas de bullets, SLAs, métricas, ícones (📃, 🕒) e textos de cabeçalho/rodapé do documento.
- Responda SOMENTE JSON válido no formato:
{"nodes":[{"id","label","type","bbox":{"x","y","width","height"}}],"edges":[{"id","source","target","label"}]}`;

const isNoiseText = (t) =>
  /^documento interno$/i.test(t) ||
  /^\d+\.\d+\s*\|\s*v[\d.]+/i.test(t) ||
  /^["“]/.test(t) ||
  /[📃🕒]/.test(t) ||
  t.length <= 1;

const fold = (s) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function bigrams(s) {
  const f = fold(s).replace(/ /g, "");
  const out = new Set();
  for (let i = 0; i < f.length - 1; i++) out.add(f.slice(i, i + 2));
  return out;
}

/** Dice coefficient sobre bigramas de caracteres. */
function dice(a, b) {
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const g of A) if (B.has(g)) inter++;
  return (2 * inter) / (A.size + B.size);
}

/**
 * Constrói frases-candidatas via clustering 2D dos spans curtos (títulos de card),
 * descartando ruído e descrições longas. Cada cluster vira uma frase candidata,
 * usada para corrigir a grafia dos rótulos da visão por similaridade textual.
 */
function buildTitleCandidates(spans) {
  const short = spans.filter(
    (s) => !isNoiseText(s.text) && s.text.length <= 28
  );

  const overlapX = (a, b) => !(a.x1 < b.x - 6 || b.x1 < a.x - 6);
  const near = (a, b) => {
    const dy = Math.min(Math.abs(a.y - b.y), Math.abs(a.y1 - b.y1));
    return dy <= 4 && overlapX(a, b);
  };

  const clusters = [];
  for (const s of short) {
    let hit = null;
    for (const c of clusters) {
      if (c.some((m) => near(m, s))) {
        hit = c;
        break;
      }
    }
    if (hit) hit.push(s);
    else clusters.push([s]);
  }
  // segunda passada: une clusters que se tocam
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

  const cands = new Set();
  // spans individuais limpos (títulos de 1 span casam exato, ex.: "Ações de Plano de Conta")
  for (const s of short) {
    const t = s.text.trim();
    if (t.length >= 3 && t.length <= 45) cands.add(t);
  }
  for (const c of clusters) {
    const minY = Math.min(...c.map((s) => s.y));
    // banda-título: só as primeiras linhas do card (exclui citação/autor abaixo)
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

/** Corrige rótulos da visão pela grafia exata do span mais similar. */
function fuse(graph, spans) {
  const candidates = buildTitleCandidates(spans);
  let corrected = 0;
  let matched = 0;
  for (const node of graph.nodes) {
    const label = (node.label || "").trim();
    if (label.length < 2) continue;
    let best = null;
    let bestScore = 0;
    for (const c of candidates) {
      const score = dice(label, c);
      // desempate: prefere candidato mais curto (título limpo, sem ruído anexado)
      if (score > bestScore + 0.02 || (Math.abs(score - bestScore) <= 0.02 && best && c.length < best.length)) {
        bestScore = Math.max(score, bestScore);
        best = c;
      }
    }
    if (best && bestScore >= 0.6) {
      matched++;
      if (best !== label) {
        node.label = best;
        corrected++;
      }
    }
  }
  return { corrected, matched, candidates: candidates.length };
}

async function main() {
  loadEnvKey("OPENAI_API_KEY");
  const pdfPath = process.argv[2] || join(process.env.USERPROFILE || ROOT, "Downloads", "003 Negócios (1).pdf");
  const mode = process.argv[3] || "strips"; // "single" | "strips"
  console.log("PDF:", pdfPath, "| mode:", mode);
  const buffer = readFileSync(pdfPath);

  const spansRes = extractSpans(buffer);
  console.log(`spans: ok=${spansRes.ok} count=${spansRes.spanCount} page=${spansRes.page?.width}x${spansRes.page?.height}`);

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  let graph;
  let image;

  const t0 = Date.now();
  if (mode === "strips") {
    const scale = 7;
    const nstrips = 4;
    const sres = renderStrips(buffer, scale, nstrips, 0.14);
    if (!sres.ok) {
      console.error("strips fail:", sres.error);
      return;
    }
    image = { width: Math.round(sres.full.w), height: Math.round(sres.full.h) };
    console.log(`strips: ${sres.strips.length} | full=${image.width}x${image.height} scale=${scale}`);
    const graphs = [];
    for (let i = 0; i < sres.strips.length; i++) {
      const st = sres.strips[i];
      const g = await visionExtract(
        client,
        st.b64,
        ` Este é o recorte ${i + 1}/${sres.strips.length} (faixa horizontal) do diagrama; foque nas formas visíveis aqui.`
      );
      // converte bbox de px do strip → px da imagem cheia
      for (const n of g.nodes) {
        if (n.bbox) {
          n.bbox.x += st.ox;
          n.bbox.y += st.oy;
        }
      }
      console.log(`  strip ${i + 1}: nodes=${g.nodes.length} edges=${g.edges.length}`);
      graphs.push(g);
    }
    graph = mergeStripGraphs(graphs, image);
  } else {
    const { png } = await rasterize(buffer, 8);
    image = pngDims(png);
    console.log(`raster: ${image.width}x${image.height}`);
    graph = await visionExtract(client, png.toString("base64"));
  }
  const ms = Date.now() - t0;
  console.log(`vision total: nodes=${graph.nodes.length} edges=${graph.edges.length} ms=${ms}`);

  let fusion = { corrected: 0, matched: 0, candidates: 0 };
  if (spansRes.ok && spansRes.spans?.length) {
    fusion = fuse(graph, spansRes.spans);
  }
  console.log(`fusão (texto): corrigidos=${fusion.corrected} casados=${fusion.matched} candidatos=${fusion.candidates}`);

  // limpeza: remove nós espúrios (ícone/vazio) e arestas órfãs (espelha produção)
  const stop = new Set(["material", "parceiros"]);
  const keep = new Set();
  graph.nodes = graph.nodes.filter((n) => {
    const l = (n.label || "").trim();
    if (l.length < 3 || stop.has(l.toLowerCase())) return false;
    keep.add(n.id);
    return true;
  });
  graph.edges = graph.edges.filter((e) => keep.has(e.source) && keep.has(e.target));

  console.log("\n===== NÓS =====");
  for (const n of graph.nodes) console.log(`  [${n.type || n.shape}] ${n.label}`);
  console.log("\n===== ARESTAS =====");
  const byId = Object.fromEntries(graph.nodes.map((n) => [n.id, n.label]));
  for (const e of graph.edges) {
    console.log(`  ${byId[e.source] ?? e.source} -> ${byId[e.target] ?? e.target}${e.label ? ` [${e.label}]` : ""}`);
  }

  writeFileSync(join(ROOT, ".planning", "golden-output.json"), JSON.stringify({ image, page: spansRes.page, fusion, graph }, null, 2), "utf8");
  console.log("\nsalvo em .planning/golden-output.json");

  if (process.env.GOLDEN_FUSION_WRITE_FIXTURE === "1") {
    const fixturePath = join(ROOT, "src/lib/import/__fixtures__/003-negocios-account-plan.draft.json");
    const fixture = {
      meta: {
        version: 1,
        sourceFile: "003 Negócios 1.pdf",
        flowName: "Account Plan",
        curatedAt: new Date().toISOString(),
        curatedBy: "golden-fusion-harness",
        notes: "Draft do harness — revisar antes de promover a golden",
      },
      method: "pdf-fusion",
      warnings: [],
      nodes: graph.nodes,
      edges: graph.edges,
    };
    writeFileSync(fixturePath, JSON.stringify(fixture, null, 2), "utf8");
    console.log(`fixture salvo em ${fixturePath}`);
  }
}

main().catch((e) => {
  console.error("ERRO:", e);
  process.exit(1);
});
