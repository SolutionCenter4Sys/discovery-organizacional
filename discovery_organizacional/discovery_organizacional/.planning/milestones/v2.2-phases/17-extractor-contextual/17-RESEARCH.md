# Phase 17: Extractor Contextual - Research

**Researched:** 2026-06-25
**Domain:** Pipeline pdf-fusion — segregação esqueleto vs. contexto, fusão literal PyMuPDF×visão
**Confidence:** HIGH (brownfield com código, spikes 004–005 e golden-fusion validados empiricamente)

## Summary

A Fase 17 estende o pipeline **`pdf-fusion`** existente (`pdf-strips` → visão por recorte → `mergeStripGraphs` → `fuseLabelsByText` → `dropSpuriousNodes`) para produzir um **esqueleto de fluxo literal** com **títulos nativos** e **textos contextuais segregados** em `annotations[]`. O motor já resolve ~90% da topologia via visão+strips+fusão Dice [VERIFIED: `src/lib/import/extractors/pdf-fusion.ts`, spike 005 README]; o gap restante é: (1) citações/bullets ainda viram nós via visão, (2) `dropSpuriousNodes` descarta losangos com label vazio (conflito IMP-03), (3) ausência de camada `annotations[]`.

**Abordagem recomendada:** pós-fusão determinística com spans PyMuPDF — classificar cada span como `title | annotation | noise`, extrair anotações por bbox de card (faixa abaixo do título), **rebaixar nós espúrios** cujo label corresponde a texto contextual, e popular `graph.annotations[]` usando o contrato da Fase 16. A visão continua responsável por topologia+formas; PyMuPDF continua responsável por grafia literal. **Não** reintroduzir pipeline semântico Agents 1–5.

**Dependência bloqueante:** Fase 16 deve entregar `ImportAnnotation` + `ImportGraph.annotations?` + schema Zod opcional antes da implementação desta fase [VERIFIED: `.planning/ROADMAP.md` Phase 16, `src/lib/import/types.ts` sem `annotations` hoje].

**Primary recommendation:** Adicionar módulo `pdf-fusion-segregate.ts`, encadear após `fuseLabelsByText` em `extractGraphFromPdfFusion`, preservar losangos vazios na limpeza, e emitir warnings de segregação incompleta.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Topologia + formas (strips HD) | API / Backend (OpenAI vision) | — | `callVisionGraphAgentOnce` — IO server-side, structured output |
| Grafia literal de títulos (Dice) | API / Backend (domínio puro) | — | `fuseLabelsByText` — spans PyMuPDF, sem LLM |
| Segregação título vs. corpo/anotação | API / Backend (domínio puro) | — | Heurística sobre spans + bbox de nós; determinística |
| População `annotations[]` | API / Backend (extractor) | — | Parte do `ImportGraph` antes do normalizer |
| Classificação action/decision/start/end | API / Backend (normalizer) | — | `classify-node-type.ts` geometry-first — **fora do escopo 17** |
| Persistência comentários no card | API / Backend + DB | — | **Fase 19** (`flow_node_comments`) |
| Associação espacial anotação→nó | API / Backend (domínio puro) | — | **Fase 18** (LAY-02 `attachToNodeId`) |
| Render canvas | Browser / Client | — | Consome `ReactFlowJson` já normalizado |

## Project Constraints (from .cursor/rules/)

- Pipeline visual **unidirecional**: extract → `ImportGraph` → `validateTopology` → `graphToReactFlow` — **proibido** `mermaidToReactFlow` no caminho visual [`.cursor/rules/import-engine-context.mdc`]
- **Geometry-first:** `shape`/`ImportNodeShape` na extração; label não decide action/decision [`.cursor/rules/import-engine-context.mdc`, `classify-node-type.ts`]
- **Sem Supabase SDK**; queries via `pg` pool [`.cursor/rules/database-stack.mdc`]
- PDF visual: **pdf-parse proibido** nos extractors; caminho primário raster+visão+PyMuPDF [STATE.md, `pdf-hybrid.ts`]
- Mermaid derivado unidirecional; `reactflow_json` canônico [`.cursor/rules/flowchart-asis.mdc`]
- Comentários/mensagens de negócio em **português**; identificadores em inglês [CONVENTIONS.md]
- Testes: **Vitest** co-localizados; `vi.mock` antes de imports [CONVENTIONS.md]
- Ao alterar contratos públicos de import, atualizar `.cursor/docs/lib/import/` [product-context.mdc]

<phase_requirements>

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| IMP-01 | Motor extrai todos os nós do fluxo conectado — inclusive fora BPMN estrito | Manter strips+merge; reforçar prompt (3 prospecções, Qualificação N/S); não colapsar em dedup só por label; remover nós-contexto que inflam contagem errada |
| IMP-02 | Título literal do card; IA não parafraseia | Manter `fuseLabelsByText` + Dice; candidatos via `buildTitleCandidates` com banda superior do card |
| IMP-03 | Condições vazias importadas como decision com label `""` | Ajustar limpeza pós-fusão: **não** filtrar `rhombus` com label vazio; vision schema já aceita label vazio |
| IMP-04 | Forma da fonte determina tipo no canvas | Visão já retorna `ImportNodeShape`; fase 17 não reclassifica por texto |
| IMP-05 | Fluxos paralelos distintos não colapsados | Dedup em `mergeStripGraphs` por centro **e** label — risco de colapsar prospecções; preferir dedup por proximidade espacial quando labels diferem |
| LAY-01 | Textos de apoio segregados do esqueleto — não viram nós | Novo passo `segregateContextualTexts(spans, graph)` → `annotations[]`; heurísticas quote/bullet/long-text |

</phase_requirements>

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| OpenAI gpt-4o | ^6.34.0 (package.json) | Topologia+formas por strip HD | Já em `vision-agent.ts`; structured output Zod strict |
| PyMuPDF (Python subprocess) | via `scripts/pdf-extract-spans.py` | Spans com bbox + grafia nativa | Já usado em `pdf-pymupdf-spans.ts`; determinístico |
| `pdf-fusion` pipeline | in-repo | Orquestrador produção | `extractGraphFromPdf` → `extractGraphFromPdfFusion` |
| zod | (project dep) | Schema vision + futuro `annotations` | `vision-schema.ts`; Fase 16 estende |
| Vitest | 3.2.4 | Regressão unitária segregação/fusão | `vitest.config.ts`, `pdf-fusion.test.ts` |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@dagrejs/dagre` | ^1.1.8 | Layout pós-import | Normalizer Fase 18 — **não** na extração |
| `scripts/golden-fusion.mjs` | in-repo | Iteração prompt/fusão ORG | Validação manual pré-golden Fase 19 |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Segregação determinística spans | Vision schema com `annotations[]` only | LLM pode omitir citações longas; spans PyMuPDF são grafia literal garantida |
| Fusão por coordenada bbox | Fusão Dice (atual) | Visão localiza mal pixels — já descartado em spike [VERIFIED: `pdf-fusion-merge.ts` header comment] |
| Vetor-only offline | pdf-fusion | Vetor produz bbox micro e inclui citações como nós [VERIFIED: spike 004 bezier-ctm 18 nós com quotes nos labels] |

**Installation:** Nenhum pacote npm novo necessário nesta fase.

**Version verification:** Stack existente confirmada em `package.json` e testes locais (`npm test -- src/lib/import/extractors/pdf-fusion.test.ts` — 6/6 pass).

## Package Legitimacy Audit

> Fase 17 **não instala pacotes externos novos**. Auditoria aplicável apenas a dependências já presentes.

| Package | Registry | slopcheck | Disposition |
|---------|----------|-----------|-------------|
| (nenhum novo) | — | slopcheck indisponível no PATH | N/A |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

*slopcheck instalado via pip mas não encontrado no PATH — recomendações de stack limitadas a deps já no repo.*

## Architecture Patterns

### System Architecture Diagram

```text
PDF buffer
    │
    ▼
renderPdfStrips (PyMuPDF, scale=7, n=4) ─────────────────────────┐
    │                                                             │
    ▼                                                             │
[por strip] callVisionGraphAgentOnce ──► llmOutputToImportGraph    │
    │         (topologia + shape + bbox strip-local)              │
    ▼                                                             │
mergeStripGraphs (dedup centro/label, remap edges)               │
    │                                                             │
    ▼                                                             │
extractPdfSpansWithPyMuPDF ◄─────────────────────────────────────┘
    │
    ▼
fuseLabelsByText (Dice ≥0.6, buildTitleCandidates)
    │
    ▼
segregateContextualTexts  ◄── NOVO Fase 17
    │   ├─ spans → annotations[] (quote/bullet/long/below-title-band)
    │   ├─ remove/relabel nós cujo label = texto contextual
    │   └─ warnings segregação
    │
    ▼
dropSpuriousNodes (AJUSTAR: preservar rhombus label="")
    │
    ▼
ImportGraph { nodes, edges, annotations?, method:"pdf-fusion", warnings }
    │
    ▼
validateTopology → graphToReactFlow (Fase 18 ajustes montagem)
```

### Recommended Project Structure

```text
src/lib/import/extractors/
├── pdf-fusion.ts              # orquestrador — encadear segregação
├── pdf-fusion-merge.ts        # fuseLabelsByText, mergeStripGraphs, dropSpuriousNodes
├── pdf-fusion-segregate.ts    # NOVO — segregateContextualTexts, isAnnotationText
├── pdf-fusion-segregate.test.ts
├── pdf-fusion.test.ts         # estender casos vazios + anotações
├── pdf-pymupdf-spans.ts       # spans (inalterado)
├── vision-prompts.ts          # reforçar regra 3 prospecções (se necessário)
├── vision-schema.ts           # annotations opcional (Fase 16)
└── post-process.ts            # mapear annotations LLM se presentes
```

### Pattern 1: Segregação determinística pós-fusão (spans × bbox)

**What:** Após corrigir labels com Dice, percorrer spans PyMuPDF não consumidos como título e classificá-los como anotação se: (a) `isAnnotationText` — aspas, bullets (`•`, `- `), SLA/métrica, comprimento >55, ou (b) caem na faixa **corpo** do card (y > minY + 5pt dentro do bbox do nó). Remover do grafo nós cuja label inteira matcha anotação e não participam de topologia válida (grau 0 ou label = citação longa).

**When to use:** Sempre que `isPyMuPdfAvailable` no caminho fusion; fallback warning se spans indisponíveis.

**Example:**

```typescript
// Source: spike 005 + golden-fusion.mjs buildTitleCandidates band filter
export function isAnnotationText(text: string): boolean {
  const t = text.trim();
  if (/^["“]/.test(t)) return true;
  if (/^[•\-–—]\s/.test(t)) return true;
  if (t.length > 55) return true;
  if (/SLA|métrica|treinamento|responsável:/i.test(t)) return true;
  return false;
}

export function segregateContextualTexts(
  graph: ImportGraph,
  spans: PdfTextSpan[]
): SegregationResult {
  const titleCandidates = new Set(buildTitleCandidates(spans).map(fold));
  const annotations: ImportAnnotation[] = [];
  const consumedSpanIds = new Set<number>();

  for (const node of graph.nodes) {
    if (!node.bbox) continue;
    const inside = spans.filter((s) => spanInsideBbox(s, node.bbox!));
    const minY = Math.min(...inside.map((s) => s.y));
    for (const s of inside) {
      const isTitleBand = s.y - minY <= 5 && titleCandidates.has(fold(s.text.trim()));
      if (isTitleBand || isNoiseText(s.text)) continue;
      if (isAnnotationText(s.text)) {
        annotations.push({
          id: `ann-${annotations.length}`,
          text: s.text.trim(),
          kind: inferAnnotationKind(s.text),
          bbox: spanToImportBBox(s),
          // attachToNodeId: Phase 18
        });
        consumedSpanIds.add(spanKey(s));
      }
    }
  }
  // Demote vision nodes whose label is annotation-only text
  const nodes = graph.nodes.filter((n) => !shouldDemoteToAnnotation(n, annotations));
  return { graph: { ...graph, nodes, annotations }, warnings: [...] };
}
```

### Pattern 2: Preservação de decision vazia (IMP-03)

**What:** `dropSpuriousNodes` hoje remove `label.length < 3` [VERIFIED: `pdf-fusion-merge.ts:236`]. Exceção: manter nós com `shape === "rhombus"` independentemente do label.

**When to use:** Último passo de limpeza no fusion path; alinhamento parcial com NOR-05 (Fase 18 generaliza).

### Pattern 3: Warnings de segregação (success criterion #5)

**What:** Acumular em `graph.warnings` (pt-BR): contagem anotações, spans contextuais órfãos (sem bbox de nó), nós removidos por segregação, fusão parcial.

**Example messages:**
- `Segregação contextual: 12 anotação(ões) extraída(s); 2 span(s) sem card pai.`
- `Fusão visão×texto: 8 rótulo(s) corrigido(s)...` (já existe)

### Anti-Patterns to Avoid

- **Reclassificar tipo por semântica do label na extração:** viola IMP-04; tipos ficam no normalizer geometry-first.
- **Fusão por coordenada vision↔span:** embaralha labels em PDFs densos [VERIFIED: comentário em `pdf-fusion-merge.ts`].
- **Descartar citações sem persistir:** viola LAY-01; devem ir para `annotations[]`, não lixo.
- **Chamar Agents 1–5 no caminho visual:** pipeline semântico destrói topologia [`.planning/research/PITFALLS.md` Pitfall 2].
- **Bloquear editor por falha de segregação:** warnings only; grafo parcial ainda válido.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| OCR / spans PDF | Parser PDF custom em TS | PyMuPDF subprocess existente | Bbox+texto já validado |
| Similaridade de strings | Levenshtein ad-hoc | `diceSimilarity` + `buildTitleCandidates` | Já calibrado no fusion |
| Vision structured output | Prompt JSON livre | `callVisionGraphAgentOnce` + Zod | Strict parse, refusal handling |
| Segregação só via LLM | Segundo agente narrativo | Heurística spans + bbox | Literalidade + CI offline |
| Comentários DB | Nova tabela | `flow_node_comments` (Fase 19) | Schema já existe |

**Key insight:** A Fase 17 adiciona **lógica determinística** sobre dados que o pipeline já extrai; não precisa de novos serviços externos.

## Common Pitfalls

### Pitfall 1: `dropSpuriousNodes` elimina IMP-03

**What goes wrong:** Losango vazio removido antes do normalizer; canvas perde gateway.
**Why it happens:** Filtro `l.length < 3` não distingue shape.
**How to avoid:** Exceção `rhombus` na limpeza fusion (Fase 17); generalizar em Fase 18 (NOR-05).
**Warning signs:** Teste `dropSpuriousNodes` com `{ shape:"rhombus", label:"" }` falha hoje [VERIFIED: `pdf-fusion.test.ts:99-115`].

### Pitfall 2: Visão inclui corpo do card no label

**What goes wrong:** Label vira parágrafo de citação; fusão Dice falha ou casa errado.
**Why it happens:** Cards Miro densos; prompt pede só título mas modelo erra.
**How to avoid:** Dice corrige títulos; segregação remove nós-parágrafo; spans longos → annotations.
**Warning signs:** Labels >55 chars nos nós pós-fusion; sampleLabels com aspas [VERIFIED: spike 004 bezier-ctm].

### Pitfall 3: Dedup de strips colapsa prospecções (IMP-05)

**What goes wrong:** Três tasks paralelas viram uma quando labels normalizados iguais ou centros próximos em faixas Y diferentes.
**Why it happens:** `mergeStripGraphs` dedup por `norm(label)` ou distância <3% [VERIFIED: `pdf-fusion-merge.ts:181-185`].
**How to avoid:** Dedup exige **ambos** label igual **e** proximidade; ou incluir faixa Y/swimlane no critério; prompt vision reforça 3 fluxos distintos [VERIFIED: `vision-prompts.ts:24`].
**Warning signs:** Contagem nós <<18 no Account Plan; ausência de "prospecção institucional/técnica/entendimento".

### Pitfall 4: Segregação sem Fase 16 bloqueia compilação

**What goes wrong:** `ImportAnnotation` inexistente em `types.ts`.
**Why it happens:** Dependência explícita Phase 16 → 17.
**How to avoid:** Executar Fase 16 primeiro; Phase 17 usa tipos importados, não redefine localmente.
**Warning signs:** `types.ts` sem `annotations` [VERIFIED: estado atual repo].

### Pitfall 5: Confundir LAY-01 com LAY-02

**What goes wrong:** Escopo inflado tentando persistir comentários ou `attachToNodeId` perfeito.
**Why it happens:** Spike 005 descreve persistência completa.
**How to avoid:** Fase 17 = segregar + popular `annotations[]` com `text/kind/bbox`; attach espacial = Fase 18; persist DB = Fase 19.

## Code Examples

### Encadeamento em pdf-fusion (padrão alvo)

```typescript
// Source: padrão existente pdf-fusion.ts + extensão proposta
let graph = mergeStripGraphs(stripGraphs, image);
graph.method = "pdf-fusion";
const warnings: string[] = [];

const spansResult = await extractPdfSpansWithPyMuPDF(buffer);
if (isPyMuPdfAvailable(spansResult) && spansResult?.spans) {
  const fused = fuseLabelsByText(graph, spansResult.spans);
  graph = fused.graph;
  warnings.push(`Fusão visão×texto: ${fused.correctedLabels} rótulo(s) corrigido(s)...`);

  const seg = segregateContextualTexts(graph, spansResult.spans);
  graph = seg.graph;
  warnings.push(...seg.warnings);
} else {
  warnings.push("PyMuPDF indisponível — segregação contextual limitada.");
}

graph = dropSpuriousNodesPreservingEmptyDecisions(graph);
graph.warnings = [...(graph.warnings ?? []), ...warnings];
```

### isNoiseText compartilhado (estado atual)

```typescript
// Source: src/lib/import/extractors/pdf-fusion-merge.ts
function isNoiseText(t: string): boolean {
  return (
    /^documento interno$/i.test(t) ||
    /^\d+\.\d+\s*\|\s*v[\d.]+/i.test(t) ||
    /^["“]/.test(t) ||
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t) ||
    t.length <= 1
  );
}
```

> **Nota:** Citações são noise para **candidatos a título**, mas devem virar **`annotations[]`**, não ser descartadas silenciosamente (LAY-01).

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Vetor-first + descartar ruído | pdf-fusion strips+visão+Dice | v1.0→v2.2 milestone | Topologia ~90%; contexto ainda perdido |
| Labels só visão | Fusão Dice PyMuPDF | `pdf-fusion-merge.ts` shipped | IMP-02 parcialmente resolvido |
| Texto contextual = lixo | `annotations[]` + comentários | v2.2 Phases 16–19 | Inverte decisão spike 001–004 |
| dropSpuriousNodes agressivo | Preservar vazios + anotações | Fase 17–18 | IMP-03 / NOR-05 |

**Deprecated/outdated:**
- Tratar `isNoiseText` como descarte global — substituir por roteamento `title | annotation | noise`.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Fase 16 entrega `ImportAnnotation` antes do exec 17 | Summary | Bloqueio de compilação |
| A2 | Heurística quote/bullet/long-text cobre ≥80% do contexto Account Plan | Pattern 1 | Anotações ainda viram nós; precisa vision annotations fallback |
| A3 | ≥18 nós no PDF `003 Negócios (1).pdf` é atingível com strips+prompt atual | Requirements | Success criterion #1 falha; iterar prompt/dedup |
| A4 | `attachToNodeId` opcional em LAY-01 para Fase 17 | Pitfall 5 | Escopo creep se ORG exigir vínculo imediato |
| A5 | Ajuste mínimo de `dropSpuriousNodes` na Fase 17 (só rhombus) é aceitável vs. esperar Fase 18 | IMP-03 | Critério #3 não verificável até Fase 18 |

## Open Questions (RESOLVED)

1. **Vision também retorna `annotations` no schema (Fase 16)?**
   - **RESOLVED:** Fase 17 usa **apenas spans PyMuPDF** como fonte primária de `annotations[]`. Se o schema vision (Fase 16) retornar `annotations` opcionais, **ignorar no Plan 17-02** — sem merge/dedup LLM nesta fase. Merge LLM+spans fica como melhoria futura se gaps persistirem pós-UAT.

2. **Contagem ≥18 nós — baseline atual?**
   - **RESOLVED:** Verificação em três camadas: (a) teste offline smoke `mergeStripGraphs` ≥18 nós sintéticos (Plan 17-03); (b) integração E2E `skipIf` com `IMPORT_FIXTURE_PDF_PATH` (Plan 17-04); (c) validação manual ORG via `scripts/golden-fusion.mjs` documentada em `17-VALIDATION.md` Manual-Only. CI default não exige PDF real.

3. **Demote vs. delete nós-contexto?**
   - **RESOLVED:** Nó com grau 0 e label = texto contextual → **remover nó**, adicionar `annotation`. Nó conectado erroneamente pela visão com label contextual → **remover nó + arestas órfãs** e emitir warning em `graph.warnings`. Não rebaixar para annotation in-place no grafo de nós.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vitest, Next API | ✓ | v23.8.0 (dev; prod Node 20 Docker) | — |
| Python 3 | PyMuPDF scripts | ✓ | 3.13.14 | Fusion falha → offline vector [VERIFIED: `pdf-hybrid.ts`] |
| PyMuPDF (`fitz`) | spans + strips | ? | — | `isPyMuPdfAvailable` false → warning, labels só visão |
| OPENAI_API_KEY | pdf-fusion primário | ? | gpt-4o | `extractOffline()` |
| IMPORT_FIXTURE_PDF_PATH | integração E2E | ? | — | Skip test `describe.skipIf` |
| PDF `003 Negócios (1).pdf` | success criteria | ✗ git | — | ORG path local; Fase 19 harness |

**Missing dependencies with no fallback:**
- Nenhum para unit tests (fixtures sintéticos de spans).

**Missing dependencies with fallback:**
- PyMuPDF ausente → segregação degradada, warnings explícitos.
- OpenAI ausente → offline path sem segregação fusion completa.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 3.2.4 |
| Config file | `vitest.config.ts` |
| Quick run command | `npm test -- src/lib/import/extractors/pdf-fusion-segregate.test.ts` |
| Full suite command | `npm test -- src/lib/import/extractors/` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| IMP-01 | ≥N nós após pipeline (smoke estrutural) | integration | `IMPORT_FIXTURE_PDF_PATH=... OPENAI_API_KEY=... npm test -- src/lib/import/fidelity/003-negocios-1.integration.test.ts` | ✅ (golden placeholder) |
| IMP-02 | Dice corrige paráfrase visão | unit | `npm test -- src/lib/import/extractors/pdf-fusion.test.ts -t fuseLabelsByText` | ✅ |
| IMP-03 | rhombus label="" sobrevive limpeza | unit | `npm test -- src/lib/import/extractors/pdf-fusion.test.ts -t dropSpurious` | ❌ Wave 0 — adicionar caso |
| IMP-04 | shape preservado pós-segregação | unit | `npm test -- src/lib/import/extractors/pdf-fusion-segregate.test.ts` | ❌ Wave 0 |
| IMP-05 | 3 labels prospecção distintos no grafo | integration/manual | golden-fusion.mjs + compare labels | ❌ Wave 0 fixture JSON |
| LAY-01 | citação → annotations[], não nodes | unit | `npm test -- src/lib/import/extractors/pdf-fusion-segregate.test.ts -t segregate` | ❌ Wave 0 |
| LAY-01 | warnings segregação presentes | unit | assert `graph.warnings` contém "Segregação" | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `npm test -- src/lib/import/extractors/pdf-fusion*.test.ts`
- **Per wave merge:** `npm test -- src/lib/import/extractors/`
- **Phase gate:** integração E2E se env disponível; senão unit suite green + `scripts/golden-fusion.mjs` manual ORG

### Wave 0 Gaps

- [ ] `src/lib/import/extractors/pdf-fusion-segregate.ts` — módulo segregação
- [ ] `src/lib/import/extractors/pdf-fusion-segregate.test.ts` — spans fixture com citação+bullets
- [ ] `src/lib/import/extractors/pdf-fusion.test.ts` — caso rhombus vazio preservado
- [ ] `src/lib/import/__fixtures__/pdf-fusion-segregate-spans.json` — spans sintéticos Account Plan-like
- [ ] Atualizar `.cursor/docs/lib/import/extractors-vision.md` — documentar passo segregação (contrato export)

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | Fora escopo extractor |
| V3 Session Management | no | — |
| V4 Access Control | no | Auth já em route handlers |
| V5 Input Validation | yes | Zod strict vision schema; validar buffer size ≤20MB |
| V6 Cryptography | no | — |

### Known Threat Patterns for stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| PDF bomb / oversized upload | DoS | `MAX_BUFFER_BYTES` 20MB [VERIFIED: `pdf-fusion.ts:24`] |
| Prompt injection via fileName | Tampering | `buildVisionUserPrompt` sanitiza newlines/trunca 120 chars |
| Log de conteúdo sensível | Info disclosure | Warnings só metadados; não logar spans completos |
| Subprocess Python injection | Tampering | `runPythonScript` com args fixos; buffer base64 |

## Sources

### Primary (HIGH confidence)

- `src/lib/import/extractors/pdf-fusion.ts` — pipeline produção atual
- `src/lib/import/extractors/pdf-fusion-merge.ts` — Dice, merge, dropSpuriousNodes
- `src/lib/import/extractors/vision-prompts.ts` — regras esqueleto vs. contexto
- `.planning/spikes/005-layered-bpmn-import/README.md` — gap analysis camadas
- `.planning/ROADMAP.md` — success criteria Phase 17
- `.planning/REQUIREMENTS.md` — IMP-01..05, LAY-01
- `scripts/golden-fusion.mjs` — iteración ORG strips+fusão

### Secondary (MEDIUM confidence)

- `.planning/spikes/004-fidelity-comparison/reports/003 Negócios (1).pdf.json` — métricas bezier vs vision
- `.planning/research/SUMMARY.md` — arquitetura 3 camadas milestone v2.2
- `.planning/research/PITFALLS.md` — anti-padrões import visual

### Tertiary (LOW confidence — validar em execução)

- Contagem ≥18 nós pós-fusion no PDF alvo (sem PDF no repo no momento da pesquisa)

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** — deps existentes, testes passando
- Architecture: **HIGH** — código e spikes alinhados
- Pitfalls: **HIGH** — evidência em testes e spike 004
- Success criterion ≥18 nós: **MEDIUM** — depende de prompt/dedup tuning + PDF real

**Research date:** 2026-06-25
**Valid until:** 2026-07-25 (estável — sem deps externas novas)

## RESEARCH COMPLETE

**Phase:** 17 - Extractor Contextual
**Confidence:** HIGH

### Key Findings

- Pipeline `pdf-fusion` já entrega topologia+fusão Dice; falta apenas passo **segregação contextual** e ajuste de limpeza para losangos vazios.
- LAY-01 deve ser **determinística via PyMuPDF spans**, não segundo agente LLM — alinha IMP-02 (literal) e permite testes offline.
- `dropSpuriousNodes` é bloqueador direto de IMP-03; corrigir na Fase 17 (exceção rhombus) mesmo com NOR-05 completo na Fase 18.
- Fase 16 (`ImportAnnotation` + `annotations?`) é **pré-requisito de compilação**, não opcional.
- IMP-05 (3 prospecções) é risco em `mergeStripGraphs` dedup por label — exige critério espacial mais estrito.

### File Created

`.planning/phases/17-extractor-contextual/17-RESEARCH.md`

### Confidence Assessment

| Area | Level | Reason |
|------|-------|--------|
| Standard Stack | HIGH | Brownfield; zero pacotes novos |
| Architecture | HIGH | Extensão linear do pdf-fusion existente |
| Pitfalls | HIGH | Reproduzível em testes atuais |

### Open Questions

- Merge annotations vision (Fase 16 schema) vs. só spans
- Baseline node count real pós-fusion no PDF ORG (validação manual golden-fusion)

### Ready for Planning

Research complete. Planner can now create PLAN.md files.
