# Phase 18: Normalizer Fidelidade — Research

**Researched:** 2026-06-25  
**Domain:** Montagem `ImportGraph` → `ReactFlowJson` sem perda lógica (normalizer + limpeza upstream)  
**Confidence:** HIGH (código inspecionado in-repo) · MEDIUM (LAY-02 depende de contrato Phase 16 ainda não implementado)

## Summary

A Phase 18 corrige cinco gargalos confirmados no pipeline visual entre extração (Phase 17) e canvas: **tamanho variável por bbox**, **descarte de nós válidos em `dropSpuriousNodes`**, **warnings de gateway limitados a binário**, **elipses intermediárias forçadas a `end`**, e **arestas órfãs descartadas apesar do warning**. O trabalho concentra-se em `src/lib/import/normalize/*` com uma alteração obrigatória em `pdf-fusion-merge.ts` (NOR-05) e ajuste espelhado em `fidelity/graph-topology.ts` (NOR-04).

O normalizer já é o ponto único de conversão (`graphToReactFlow` chamado por `import-engine.ts`, Miro adapter e `compare-fixture`) [VERIFIED: codebase grep]. Dimensões canônicas do editor já existem em `src/lib/flowchart/node-size-fallback.ts` (`action: 180×64`, `decision: 200×130`, etc.) — duplicadas hoje em `apply-import-layout.ts` [VERIFIED: file read]. NOR-01 deve **sempre** retornar esses fallbacks e **nunca** propagar `bbox.width/height` para `ReactFlowNode.width/height`, mantendo bbox apenas para posicionamento/layout.

LAY-02 (associação espacial de anotações) pertence a esta fase mas **depende** do tipo `ImportAnnotation` e campo `annotations[]` da Phase 16 — ainda ausentes em `types.ts` [VERIFIED: grep sem matches]. O planner deve sequenciar: tipos Phase 16 disponíveis → novo módulo `attach-annotations.ts` → integração em `graphToReactFlow` retornando anotações com `attachToNodeId` resolvido (persistência em `flow_node_comments` fica na Phase 19).

**Primary recommendation:** Refatorar o normalizer para fidelidade lógica — SSOT de tamanho via `node-size-fallback`, heurística de elipse baseada só em graus in/out (sem “meio vira end”), warnings de ramo para N saídas, placeholders para nós ausentes, e `dropSpuriousNodes` restrito a ícones/stoplist sem remover losangos vazios nem nós conectados.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| NOR-01 dimensão uniforme | Domínio (`normalize/apply-import-layout`) | — | `width/height` são propriedades do nó RF; decisão no normalizer |
| NOR-02 arestas órfãs / placeholder | Domínio (`normalize/graph-to-reactflow`) | API (`import-engine` propaga warnings) | Criação de nó sintético e edge válido é regra de montagem |
| NOR-03 labels multi-gateway | Domínio (`normalize/branch-label`) | Fidelidade (`validate-topology` relaxar regra out=2) | Labels vivem em `ReactFlowEdge`; validação BPM não deve forçar binário |
| NOR-04 elipse intermediária | Domínio (`normalize/classify-node-type`) | Fidelidade (`graph-topology` espelho) | `FlowNodeType` definido na classificação geometry-first |
| NOR-05 preservar nós válidos | Extrator (`pdf-fusion-merge`) + pipeline | Normalizer (não re-filtrar) | `dropSpuriousNodes` roda **antes** do normalizer em `pdf-fusion.ts` |
| LAY-02 attach annotations | Domínio (`normalize/attach-annotations` novo) | Extrator (fornece `annotations[]` Phase 17) | Proximidade bbox é pós-extração, pré-persistência |
| Layout LR pós-import | Domínio (`apply-import-layout` + dagre) | — | Já decidido: fidelidade lógica, não pixel [VERIFIED: ROADMAP Out of Scope] |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| TypeScript | 5 (projeto) | Normalizer puro | Já é a stack do motor import |
| Vitest | 3.2.4 | Regressão unitária | `npm test` — 15+ testes em `normalize/` [VERIFIED: package.json + fixtures] |
| `@/lib/flowchart/node-size-fallback` | in-repo | SSOT dimensões editor | Alinhado a `node-frame.tsx` e dagre `nodeWidth: 180` [VERIFIED: codebase] |
| `@/lib/flowchart/layout-dagre` | ^1 via wrapper | Layout LR pós-import | Invariante produto; não alterar nesta fase |
| `ImportGraph` / `ReactFlowJson` | `src/lib/import/types.ts`, `@/types` | Contrato entre camadas | Pipeline unidirecional documentado [VERIFIED: import-engine-context.mdc] |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `overlapArea` pattern (`pdf-node-utils.ts`) | in-repo | Proximidade bbox LAY-02 | Reutilizar lógica de contenção/overlap, não reimplementar distância euclidiana ad hoc |
| `computeDegrees` (`graph-topology.ts`) | in-repo | Classificação elipse | Já usado em `classify-node-type` e `validate-topology` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Placeholder node (NOR-02) | Só warning + edge omitida | Viola NOR-02 e quebra contagem de arestas no golden |
| Novo `FlowNodeType` "milestone" | Elipse intermediária como `start` (círculo) | Menor escopo; palette já renderiza círculo verde — suficiente para marcos Account Plan [ASSUMED: aceitável para ORG até feedback] |
| Mover `dropSpuriousNodes` para normalizer | Corrigir só no extrator | Extrator é quem chama hoje; normalizer não re-invoca — corrigir na fonte + teste de contrato |

**Installation:** Nenhum pacote novo nesta fase.

**Version verification:** N/A — zero dependências externas novas.

## Package Legitimacy Audit

> Esta fase **não instala pacotes npm**. Auditoria dispensada.

| Package | Disposition |
|---------|-------------|
| — | N/A |

**Packages removed due to slopcheck [SLOP]:** none  
**Packages flagged [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```text
ImportGraph (nodes, edges, annotations? from Phase 16/17)
        │
        ▼
┌───────────────────┐
│ classifyGraphNodes │  geometry-first; ellipses → start/end/milestone
└─────────┬─────────┘
          ▼
┌───────────────────┐     warnings acumulados
│ resolveImportNodeSize │  NOR-01: sempre FALLBACK_SIZE_BY_TYPE
└─────────┬─────────┘
          ▼
┌───────────────────┐
│ ensureEdgeEndpoints │  NOR-02: placeholder p/ id ausente
└─────────┬─────────┘
          ▼
┌───────────────────┐
│ build ReactFlowEdges │  labels verbatim (normalizeBranchLabel)
└─────────┬─────────┘
          ▼
┌──────────────────────────┐
│ appendBranchLabelWarnings │  NOR-03: decision com N≥2 saídas
└─────────┬────────────────┘
          ▼
┌───────────────────┐
│ attachAnnotations │  LAY-02: bbox → attachToNodeId
└─────────┬─────────┘
          ▼
┌───────────────────┐
│ resolveImportLayout │  dagre LR (forceDagre default true)
└─────────┬─────────┘
          ▼
ReactFlowJson v2 + warnings[] (+ annotations resolvidas)
```

**Upstream (fora do normalizer, mesma fase NOR-05):**

```text
pdf-fusion.ts → dropSpuriousNodes (restrito) → ImportGraph
```

### Recommended Project Structure

```text
src/lib/import/normalize/
├── graph-to-reactflow.ts      # orquestra; NOR-02 placeholders
├── apply-import-layout.ts     # NOR-01 resolveImportNodeSize
├── classify-node-type.ts      # NOR-04 resolveEllipseTypes
├── branch-label.ts            # NOR-03 multi-gateway warnings
├── attach-annotations.ts      # LAY-02 (novo)
└── *.test.ts                  # fixtures por requisito

src/lib/import/extractors/
├── pdf-fusion-merge.ts        # NOR-05 dropSpuriousNodes
└── pdf-fusion.test.ts         # atualizar casos vazio/curto

src/lib/import/fidelity/
├── graph-topology.ts          # espelhar NOR-04 em resolveTerminalNodeIds
└── validate-topology.ts       # relaxar DECISION_WRONG_OUT_DEGREE (NOR-03)
```

### Pattern 1: Dimensão uniforme (NOR-01)

**What:** `resolveImportNodeSize` ignora dimensões de bbox; importa `FALLBACK_SIZE_BY_TYPE` de `node-size-fallback.ts` (eliminar duplicata local).

**When to use:** Todo nó em `graphToReactFlow`.

**Example:**

```typescript
// Source: src/lib/flowchart/node-size-fallback.ts (in-repo)
import { nodeSizeFallback } from "@/lib/flowchart/node-size-fallback";

export function resolveImportNodeSize(
  _node: ImportNode,
  type: FlowNodeType
): { width: number; height: number } {
  return nodeSizeFallback(type);
}
```

**Nota:** ROADMAP menciona “180×80”; o token vigente para `action` é **180×64** [VERIFIED: node-size-fallback.ts]. Planner deve alinhar critério de aceite ao SSOT, não ao número arredondado do roadmap.

### Pattern 2: Placeholder para endpoint ausente (NOR-02)

**What:** Antes de filtrar edges, coletar ids referenciados em `edges` ausentes em `nodes`; sintetizar nó `action` com label `[referência ausente]` e warning explícito; **incluir** a aresta no JSON.

**When to use:** `!nodeIds.has(edge.source) || !nodeIds.has(edge.target)`.

**Example:**

```typescript
// Source: padrão derivado de graph-to-reactflow.ts L91-96 + NOR-02
const missingIds = new Set<string>();
for (const edge of graph.edges) {
  if (!nodeIds.has(edge.source)) missingIds.add(edge.source);
  if (!nodeIds.has(edge.target)) missingIds.add(edge.target);
}
for (const id of missingIds) {
  warnings.push(`Nó placeholder criado para referência ausente na extração: "${id}"`);
  nodes.push({
    id,
    type: "action",
    position: { x: 0, y: 0 },
    width: nodeSizeFallback("action").width,
    height: nodeSizeFallback("action").height,
    data: { label: `[ausente: ${id}]`, source: "ai-generated", /* ai_run */ },
  });
  nodeIds.add(id);
}
// seguir loop de edges sem continue por nó ausente
```

### Pattern 3: Elipse — fim só com out-degree 0 (NOR-04)

**What:** Remover bloco que marca elipses intermediárias do meio de `startCandidates` como `end` (linhas 91–99 atuais). Regra: `end` ⇔ `outDegree===0 && inDegree>=1`; elipse com entrada e saída ⇒ `start` (marco intermediário, círculo verde).

**When to use:** `resolveEllipseTypes` e espelho `resolveTerminalNodeIds`.

**Anti-Pattern atual a remover:**

```typescript
// REMOVER — causa NOR-04
for (let i = 1; i < sorted.length - 1; i++) {
  result.set(sorted[i].id, "end");
}
```

### Pattern 4: `dropSpuriousNodes` seguro (NOR-05)

**What:** Nunca remover: `shape === "rhombus"` (label vazio OK — IMP-03); nós com qualquer aresta incidente; labels na stoplist de ícone apenas.

**Example:**

```typescript
// Source: pdf-fusion-merge.ts — substituir filtro L234-239
const nodeIdSet = new Set(graph.nodes.map((n) => n.id));
const incident = new Set<string>();
for (const e of graph.edges) {
  incident.add(e.source);
  incident.add(e.target);
}
const nodes = graph.nodes.filter((n) => {
  const l = (n.label || "").trim();
  if (n.shape === "rhombus") return true; // condição vazia preservada
  if (incident.has(n.id)) return true; // conectado = válido
  if (l.length === 0) return false;
  if (stop.has(fold(l))) return false;
  return true;
});
```

### Pattern 5: Anotações por proximidade (LAY-02)

**What:** Para cada `ImportAnnotation` sem `attachToNodeId`, escolher nó com maior `overlapArea(annotation.bbox, node.bbox)`; empate → menor distância entre centróides; se overlap zero → warning `Anotação sem card pai próximo`.

**When to use:** `graph.annotations?.length` após Phase 16.

**Dependency:** Tipos `ImportAnnotation` / campo `annotations` em `ImportGraph` [BLOCKED until Phase 16].

### Anti-Patterns to Avoid

- **Reintroduzir tamanho por bbox:** quebra paridade visual do editor e teste `graph-to-reactflow.test.ts` “preserva bbox” (deve preservar **posição**, não dimensão).
- **Duplicar `FALLBACK_SIZE_BY_TYPE`:** já triplicado (apply-import-layout, swimlane-layout, node-size-fallback) — Phase 18 consolida pelo menos import path.
- **Forçar Sim/Não:** `normalizeBranchLabel` já é verbatim; não adicionar inferência semântica.
- **Sincronizar só `classify-node-type`:** `graph-topology.resolveTerminalNodeIds` copia a mesma heurística (comentário D-02) — drift quebra `validate-topology` vs canvas.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Dimensões por tipo | Mapa local no normalizer | `nodeSizeFallback()` | SSOT editor + dagre |
| Layout LR | Posições manuais heurísticas | `applyDagreLayout` existente | Produto canonicaliza LR |
| Overlap bbox | Distância ad hoc | `overlapArea` de `pdf-node-utils.ts` | Já validado em PDF vector |
| Classificação shape | Regex em label | `classifyShapeToFlowType` | Invariante geometry-first |
| Dedup fusão strips | Novo algoritmo | `mergeStripGraphs` (Phase 17) | Fora do escopo 18 |

**Key insight:** O normalizer monta; não deve reinterpretar semântica nem descartar silenciosamente — warnings + placeholders preservam confiança do analista.

## Common Pitfalls

### Pitfall 1: Teste legado “preserva bbox width/height”

**What goes wrong:** `graph-to-reactflow.test.ts` L57-73 espera `width: 180, height: 60` do bbox — falha após NOR-01.  
**How to avoid:** Atualizar teste para assert `width/height === nodeSizeFallback("action")` e `position` do bbox.

### Pitfall 2: `validate-topology` vs gateway 3 vias

**What goes wrong:** `DECISION_WRONG_OUT_DEGREE` exige `out === 2` (L60-70) — gera warning falso em prospecções Account Plan.  
**How to avoid:** Alterar para warning apenas se `out === 0` ou documentar como aceito; alinhar com NOR-03.

### Pitfall 3: `dropSpuriousNodes` só no teste

**What goes wrong:** Corrigir merge mas esquecer `pdf-fusion.ts` L112 — regressão em produção.  
**Warning signs:** Condição vazia some no PDF fusion mas passa em teste unitário isolado do merge.

### Pitfall 4: Placeholder sem layout

**What goes wrong:** Nós em `(0,0)` sobrepostos.  
**How to avoid:** Placeholders criados **antes** de `resolveImportLayout`; dagre default `forceDagre: true` reposiciona.

### Pitfall 5: LAY-02 sem Phase 16

**What goes wrong:** Compilar `attach-annotations.ts` sem tipos.  
**How to avoid:** Wave 0 da fase verifica `ImportAnnotation` em `types.ts` ou stub mínimo herdado da 16.

## Code Examples

### Multi-gateway warnings (NOR-03)

```typescript
// Source: branch-label.ts — generalizar loop
for (const [nodeId, nodeType] of typeByNodeId) {
  if (nodeType !== "decision") continue;
  const outs = outgoing.get(nodeId) ?? [];
  if (outs.length < 2) continue;

  const labeled = outs.filter((e) => normalizeBranchLabel(e.label) !== undefined);
  const unlabeled = outs.filter((e) => normalizeBranchLabel(e.label) === undefined);

  if (labeled.length === 0) {
    warnings.push(
      `Gateway "${nodeId}" com ${outs.length} saídas sem label de ramo capturado na fonte`
    );
    continue;
  }
  for (const edge of unlabeled) {
    warnings.push(
      `Aresta "${edge.id}" do gateway "${nodeId}" sem label de ramo capturado na fonte`
    );
  }
}
```

### Teste elipse intermediária (NOR-04)

```typescript
// Fixture sugerida — classify-node-type.test.ts
const nodes = [
  importNode("m1", "ellipse", "Account Plan", { x: 100, y: 0, width: 80, height: 40 }),
  importNode("m2", "ellipse", "Account Review", { x: 300, y: 0, width: 80, height: 40 }),
  importNode("act", "rectangle", "Ação"),
];
const edges = [
  edge("e1", "m1", "act"),
  edge("e2", "act", "m2"),
];
const types = classifyGraphNodes(nodes, edges);
expect(types.get("m1")).toBe("start"); // ou milestone
expect(types.get("m2")).not.toBe("end"); // in>0 out>0 — NÃO end
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Bbox → width/height no import | Uniform `nodeSizeFallback` | Phase 18 (proposto) | NOR-01 |
| `dropSpuriousNodes` label.length<3 | Shape/edge-aware filter | Phase 18 (proposto) | NOR-05 / IMP-03 |
| Gateway warnings só out=2 | N≥2 saídas | Phase 18 (proposto) | NOR-03 |
| Middle ellipse → end | end só out=0 | Phase 18 (proposto) | NOR-04 |
| Orphan edge dropped | Placeholder + edge kept | Phase 18 (proposto) | NOR-02 |

**Deprecated/outdated:**

- Teste “filtra aresta órfã” (`graph-to-reactflow.test.ts` L100-109) — comportamento contradiz NOR-02; substituir por “cria placeholder e mantém aresta”.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Elipse intermediária como `start` (não novo tipo) é aceitável visualmente para marcos | NOR-04 | ORG pode pedir tipo/cor distinta — escopo extra |
| A2 | Token canônico action é 180×64, não 180×80 do roadmap | NOR-01 | Critério de aceite mal redigido |
| A3 | Phase 16 entrega `annotations[]` antes da implementação LAY-02 | LAY-02 | Bloqueio de compilação |
| A4 | Relaxar `DECISION_WRONG_OUT_DEGREE` faz parte desta fase | NOR-03 | Warnings enganosos permanecem |

## Open Questions

1. **LAY-02: anotação já vem com `attachToNodeId` da Phase 17?**
   - What we know: Phase 17 segrega citações para `annotations[]`; ROADMAP não garante id pré-preenchido.
   - Recommendation: `attach-annotations` só preenche quando ausente; respeitar id explícito do extrator.

2. **Placeholder label pt-BR**
   - What we know: warnings em pt-BR; label de nó visível ao analista.
   - Recommendation: `[ausente]` ou truncar id — confirmar com ORG na UAT Phase 19.

3. **Múltiplas elipses in-degree 0 (paralelos)**
   - What we know: heurística X só deve decidir **start** entre paralelos, nunca **end** sem out=0.
   - Recommendation: teste com 2 elipses in=0; ambas `start` exceto se uma tiver out=0.

## Environment Availability

> Step 2.6: SKIPPED — fase é código/testes unitários; sem novas dependências externas.

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vitest | ✓ | 20+ | — |
| Vitest | NOR-01..05 tests | ✓ | 3.2.4 | — |
| PostgreSQL | — | — | — | Não necessário para unitários do normalizer |
| OpenAI | — | — | — | Golden integração é Phase 19 |

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 3.2.4 |
| Config file | `vitest.config.ts` |
| Quick run command | `npm test -- src/lib/import/normalize/` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| NOR-01 | Todos os nós importados usam `nodeSizeFallback(type)` | unit | `npm test -- src/lib/import/normalize/apply-import-layout.test.ts` | ✅ (estender) |
| NOR-02 | Aresta com endpoint ausente → placeholder + warning + edge no JSON | unit | `npm test -- src/lib/import/normalize/graph-to-reactflow.test.ts` | ✅ (reescrever caso órfão) |
| NOR-03 | Gateway 3+ saídas mantém labels; warnings por aresta sem label | unit | `npm test -- src/lib/import/normalize/branch-label.test.ts` | ✅ (adicionar fixture multi) |
| NOR-04 | Elipse in>0 out>0 não vira `end` | unit | `npm test -- src/lib/import/normalize/classify-node-type.test.ts` | ✅ (adicionar caso) |
| NOR-05 | `dropSpuriousNodes` preserva rhombus vazio e nós conectados curtos | unit | `npm test -- src/lib/import/extractors/pdf-fusion.test.ts` | ✅ (reescrever) |
| LAY-02 | Anotação sem attach → nó mais próximo por overlap | unit | `npm test -- src/lib/import/normalize/attach-annotations.test.ts` | ❌ Wave 0 |
| LAY-02 | Anotação sem pai → warning listado | unit | idem | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `npm test -- src/lib/import/normalize/`
- **Per wave merge:** `npm test -- src/lib/import/`
- **Phase gate:** `npm test` green antes de `/gsd-verify-work`

### Wave 0 Gaps

- [ ] `src/lib/import/normalize/attach-annotations.ts` + test — LAY-02 (após tipos Phase 16)
- [ ] `src/lib/import/__fixtures__/gateway-multi.json` — 3 saídas prospecção
- [ ] `src/lib/import/__fixtures__/ellipse-milestones.json` — NOR-04
- [ ] Atualizar `graph-to-reactflow.test.ts` — NOR-01 posição vs dimensão; NOR-02 placeholder
- [ ] Atualizar `pdf-fusion.test.ts` — NOR-05 condição vazia
- [ ] Opcional: `validate-topology.test.ts` — gateway 3 vias sem `DECISION_WRONG_OUT_DEGREE`

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | Grafo já validado upstream; placeholders não executam HTML; labels truncados 120 chars em `graphToReactFlow` L69 |
| V6 Cryptography | no | — |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Label/HTML injection no canvas | Tampering | `node.label.slice(0,120)`; `rawHtml` só denseCard; comentários Phase 19 via markdown sanitizado |
| DoS via grafo enorme | Availability | Limites já em extractors (PDF 20MB); normalizer O(n) — sem mudança |

## Project Constraints (from .cursor/rules/)

- Pipeline visual **unidirecional** — proibido `mermaidToReactFlow` no import visual [import-engine-context.mdc]
- Classificação **geometry-first** — label não decide action/decision [import-engine-context.mdc]
- Mermaid derivado só downstream via `reactFlowToMermaid` [flowchart-asis.mdc]
- Queries DB só em `src/lib/db/*` — Phase 18 não persiste comentários (Phase 19)
- Comentários/mensagens de negócio em **português**; identificadores em inglês [CONVENTIONS]
- Imports no topo do arquivo — sem inline imports [no-inline-imports.mdc]
- Switch unions com `never` exhaustivo [typescript-exhaustive-switch.mdc]
- Testes: `vi.mock` antes dos imports do módulo sob teste [CONVENTIONS]

## Sources

### Primary (HIGH confidence)

- `src/lib/import/normalize/graph-to-reactflow.ts` — pipeline atual, orphan edge L93-96
- `src/lib/import/normalize/apply-import-layout.ts` — `resolveImportNodeSize` L77-88
- `src/lib/import/normalize/classify-node-type.ts` — `resolveEllipseTypes` L91-99
- `src/lib/import/normalize/branch-label.ts` — `outs.length !== 2` L33
- `src/lib/import/extractors/pdf-fusion-merge.ts` — `dropSpuriousNodes` L236
- `src/lib/flowchart/node-size-fallback.ts` — dimensões canônicas
- `.planning/REQUIREMENTS.md` — LAY-02, NOR-01..05
- `.planning/research/SUMMARY.md` — gargalos confirmados L60-66

### Secondary (MEDIUM confidence)

- `.planning/ROADMAP.md` Phase 18 success criteria
- `.cursor/docs/lib/import/normalizer.md` — documentação (atualizar pós-implementação)
- `src/lib/import/fidelity/validate-topology.ts` — conflito gateway out=2

### Tertiary (LOW confidence)

- Roadmap “180×80” vs código 180×64 — usar SSOT código [ASSUMED A2]

## Metadata

**Confidence breakdown:**

- Standard stack: **HIGH** — brownfield, zero pacotes novos
- Architecture: **HIGH** — arquivos e call graph inspecionados
- Pitfalls: **HIGH** — testes existentes documentam comportamento legado a inverter
- LAY-02: **MEDIUM** — depende Phase 16 não mergeada

**Research date:** 2026-06-25  
**Valid until:** 2026-07-25 (estável) · rever LAY-02 após Phase 16 merge

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LAY-02 | Textos contextuais associados ao card mais próximo por proximidade espacial (bbox) | Novo `attach-annotations.ts` com overlap/centróide; integrar em `graphToReactFlow`; warnings para órfãos contextuais; depende `ImportAnnotation` Phase 16 |
| NOR-01 | Cards importados com dimensão padrão uniforme do editor | `resolveImportNodeSize` → `nodeSizeFallback(type)` sempre; remover uso de bbox para width/height; consolidar SSOT |
| NOR-02 | Arestas com source/target não extraído → warning explícito, não descarte silencioso | Placeholder nodes + manter edge; atualizar teste que hoje espera filtragem |
| NOR-03 | Gateways 3+ saídas preservam labels sem forçar Sim/Não | Generalizar `appendBranchLabelWarnings`; relaxar `validate-topology` out=2; fixture multi-gateway |
| NOR-04 | Elipses intermediárias não reclassificadas como `end` | Remover middle→end em `resolveEllipseTypes`; espelhar em `graph-topology.ts`; tipo `start` para marco |
| NOR-05 | `dropSpuriousNodes` não remove fluxo válido (vazio, label curto) | Filtro shape/edge-aware em `pdf-fusion-merge.ts`; preservar rhombus vazio; testes atualizados |
</phase_requirements>

## RESEARCH COMPLETE

**Phase:** 18 - Normalizer Fidelidade  
**Confidence:** HIGH (normalizer/NOR) · MEDIUM (LAY-02 cross-phase)

### Key Findings

- Cinco bugs mapeados 1:1 a arquivos concretos com linhas identificadas; correções são localizadas, não rewrite do motor.
- Dimensão canônica já existe em `node-size-fallback.ts` — NOR-01 é remover propagação de bbox, não inventar tokens novos.
- `dropSpuriousNodes` vive no extrator PDF fusion (antes do normalizer) — NOR-05 exige mudança em `pdf-fusion-merge.ts` + teste.
- NOR-02 contradiz teste unitário atual que celebra descarte de aresta órfã — planner deve inverter expectativa.
- LAY-02 requer `annotations[]` da Phase 16; algoritmo de overlap reutilizável de `pdf-node-utils.ts`.

### File Created

`.planning/phases/18-normalizer-fidelidade/18-RESEARCH.md`

### Confidence Assessment

| Area | Level | Reason |
|------|-------|--------|
| Standard Stack | HIGH | Sem deps novas; SSOT in-repo |
| Architecture | HIGH | Call graph e módulos verificados |
| Pitfalls | HIGH | Testes legados marcam breaking changes |
| LAY-02 | MEDIUM | Tipo `ImportAnnotation` ainda ausente |

### Open Questions

- Label UX do placeholder `[ausente]` vs id cru
- Aceitação visual de marco intermediário como `start` (círculo verde)

### Ready for Planning

Research complete. Planner can now create PLAN.md files.
