# Phase 9: Edges Reconectáveis + Round-Trip Import — Research

**Researched:** 2026-06-23  
**Domain:** React Flow 12 edge reconnect + schema v2 serialization + import normalizer  
**Confidence:** HIGH (API verificada em `@xyflow/react` ^12.10.2 instalado + codebase auditado)

## Summary

A Fase 9 entrega três capacidades acopladas: **reconexão fluida de edges** (EDGE-01), **registry extensível de tipos de edge** (EDGE-02) e **round-trip fiel import → canvas → persistência** para campos v2 de edge (SCHM-03). O codebase já possui `EDGE_TYPES` com `EditableEdge` envolvendo smoothstep/default/bezier/straight, mas **não** implementa `onReconnect`, `edgesReconnectable`, serialização de `sourceHandle`/`targetHandle`/`markerEnd`, nem enriquecimento v2 em `graphToReactFlow`.

A API oficial do React Flow 12 resolve EDGE-01 com três peças: prop `onReconnect` no `<ReactFlow>`, utilitário `reconnectEdge(oldEdge, newConnection, edges, options)` exportado de `@xyflow/react`, e anchors de reconexão renderizados automaticamente pelo `EdgeWrapper` quando `edgesReconnectable` (default `true`) e `onReconnect` estão definidos [CITED: reactflow.dev/examples/edges/reconnect-edge]. **Recomendação crítica:** usar `shouldReplaceId: false` em `reconnectEdge` para preservar `edge.id` estável (undo, autosave, referências internas).

SCHM-03 não exige alterar extractors (pdf/svg/vision) — apenas `graphToReactFlow` + camada de serialização canvas (`toRfEdges` / `toFlowEdge`). Campos v2 de edge devem ser **tipados e migrados na Fase 7** (SCHM-01/02); a Fase 9 assume essa fundação e fecha o pipeline import → editor → JSON persistido.

**Primary recommendation:** Implementar `onReconnect` com `reconnectEdge(..., { shouldReplaceId: false })`, extrair serialização edge para módulo testável, estender `graphToReactFlow` com defaults v2 (`markerEnd`, `type`, handles quando inferíveis), e formalizar o padrão `EDGE_TYPES` sem tocar o núcleo do canvas.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SCHM-03 | Motor de importação persiste campos de edge compatíveis com editor v2 (round-trip pós-import) | Seção SCHM-03 + `graphToReactFlow` defaults + `toRfEdges`/`toFlowEdge` pass-through + testes Vitest import→serialize |
| EDGE-01 | Analista move/reconecta edges com fluidez equivalente aos exemplos oficiais RF | `onReconnect` + `reconnectEdge` + `edgesReconnectable` [CITED: reactflow.dev] |
| EDGE-02 | Edges customizáveis via registry (`BaseEdge` + componentes dedicados) | Padrão existente `EDGE_TYPES` + extensão documentada em `edge-types/index.ts` |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Drag reconnect de extremidade de edge | Browser / Client (`EditorCanvas`) | — | Interação direta no React Flow; estado local `useEdgesState` |
| Handler `onReconnect` + merge de connection | Browser / Client (`canvas.tsx`) | Domain (`reconnectEdge` util RF) | Lógica de update é util RF; Orchestra decide preservar id e campos v2 |
| Registry `EDGE_TYPES` | Browser / Client (`edge-types/`) | — | React Flow resolve `edge.type` → componente custom |
| Render path/marker da edge | Browser / Client (`EditableEdge`) | Domain puro (path math futuro Fase 10) | `BaseEdge` recebe `markerEnd`/`path` calculados |
| Defaults v2 no import | Domain (`graph-to-reactflow.ts`) | API (`import-engine.ts` pass-through) | Normalizer topology-first; extractors inalterados |
| Persistência `reactflow_json` | API + DB | Client serialize | JSONB armazena blob; serialização bidirecional no client |
| Migração schema v1→v2 | Domain (`migrateReactFlowJson`) | API entry points (load/apply) | **Pré-requisito Fase 7** — Fase 9 consome, não redefine |

## Project Constraints (from .cursor/rules/)

- **`reactflow_json` canônico** na edição; Mermaid derivado unidirecionalmente (`flowchart-asis.mdc`)
- **Human-first:** editor nunca bloqueado por IA; import visual via `ImportGraph → graphToReactFlow` (`import-engine-context.mdc`)
- **Sem React Flow Pro** — reconnect e custom edges via OSS (`REQUIREMENTS.md` Out of Scope)
- **Queries fluxograma** somente via `flowchart-queries.ts`; sem ALTER TABLE para v2 (campos opcionais em JSONB)
- **Convenções:** kebab-case módulos, `"use client"` no editor, tipos em `@/types/flowchart.ts`, testes Vitest co-located `*.test.ts`
- **Auth:** rotas protegidas com `requireAuth` — Fase 9 não adiciona endpoints novos
- **GSD:** Phase 7 pode não estar executada — plano deve declarar dependências hard vs soft

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@xyflow/react` | ^12.10.2 (registry: 12.11.1) [VERIFIED: npm registry] | Canvas, `onReconnect`, `reconnectEdge`, `EDGE_TYPES` | Stack locked; já integrado em `canvas.tsx` |
| `@xyflow/system` | transitivo via RF | `reconnectEdge`, `MarkerType`, `ConnectionMode` | API edge utilities oficiais |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Vitest | ^3.2.4 | Unit tests serialização + import | Nyquist validation |
| TypeScript 5 | strict | Tipos v2 `ReactFlowEdge` | SCHM-03 compile-time safety |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `reconnectEdge` built-in | Remover edge + `addEdge` manual | Duplicatas, perda de `data`, IDs instáveis — **não usar** |
| `shouldReplaceId: true` (RF default) | `shouldReplaceId: false` | Default RF troca id da edge; Orchestra precisa id estável |
| Novo pacote edge registry | `EDGE_TYPES` existente | Registry já funcional; só formalizar extensão |

**Installation:** Nenhum pacote novo nesta fase.

**Version verification:**
```bash
npm view @xyflow/react version   # 12.11.1 (2026-06-23)
npm list @xyflow/react             # ^12.10.2 no projeto
```

## Package Legitimacy Audit

> Fase não instala pacotes externos novos. `@xyflow/react` já presente no lockfile.

| Package | Registry | slopcheck | Disposition |
|---------|----------|-----------|-------------|
| _(nenhum novo)_ | — | slopcheck indisponível | N/A |

**Pacotes removidos [SLOP]:** none  
**Pacotes flagged [SUS]:** none

## Dependency on Phase 7 (Schema v2)

| Item | Owner | Blocking for Phase 9? | Notes |
|------|-------|----------------------|-------|
| `ReactFlowJson.version: 2` + campos opcionais edge | Phase 7 (SCHM-01) | **Hard** | `markerEnd`, `markerStart`, `sourceHandle`, `targetHandle`, `style`, `controlPoints?`, `edgePathMode?` em `ReactFlowEdge` / `FlowEdgeData` |
| `migrateReactFlowJson()` em load/autosave/import apply | Phase 7 (SCHM-02) | **Hard** | Entry points: `getFlowchart`, upload apply, bootstrap |
| Handles 4 lados + `ConnectionMode.Loose` | Phase 7 (CONN-01) | **Soft→Hard** | Reconnect *funciona* com 2 handles L/R; fluidez “estilo whiteboard” exige 4 lados |
| Undo/redo capturando reconnect | Phase 7 (HIST-02) | **Soft** | Reconnect sem undo é regressão UX; integrar `push` no `onReconnect` |
| `toRfEdges` / `toFlowEdge` pass-through v2 | Phase 7 ou **9** | **Hard** | Hoje `toFlowEdge` descarta `markerEnd`, handles, style RF-native |
| Defaults `markerEnd` editável pelo analista | Phase 8 (EDGE-03/05) | **Out of scope 9** | Fase 9 define **default no import**; UI de troca de marker fica Fase 8 |
| Control points editáveis | Phase 10 (EDGE-06) | **Out of scope 9** | Tipos podem existir; Fase 9 só preserva se presentes |

**O que Phase 9 entrega mesmo se Phase 8 não rodou:** reconnect + registry + import defaults + serialização round-trip.  
**O que Phase 9 NÃO deve antecipar:** UI de markers (Fase 8), path CP drag (Fase 10).

## Architecture Patterns

### System Architecture Diagram

```mermaid
flowchart LR
  subgraph Import["Import pipeline"]
    IG[ImportGraph]
    G2RF[graphToReactFlow]
    IG --> G2RF
  end

  subgraph Persist["Persistência"]
    API["/api/.../flowchart"]
    DB[(process_flowcharts.reactflow_json)]
    G2RF --> API --> DB
  end

  subgraph Editor["Editor canvas"]
    LOAD[migrateReactFlowJson]
    TRF[toRfEdges]
    RF[ReactFlow onReconnect]
    TFE[toFlowEdge]
    REG[EDGE_TYPES → EditableEdge]
    DB --> LOAD --> TRF --> RF
    RF --> REG
    RF --> TFE
  end

  TFE --> API
```

### Recommended Project Structure

```
src/
├── types/flowchart.ts                          # MODIFICAR (se Phase 7 pendente: coordenar)
├── lib/flowchart/
│   └── reactflow-edge-serialization.ts         # NOVO — toRfEdges/toFlowEdge + marker helpers
├── lib/import/normalize/
│   └── graph-to-reactflow.ts                   # MODIFICAR — defaults v2 edges
├── components/processes/flowchart/editor/
│   ├── canvas.tsx                              # MODIFICAR — onReconnect, edgesReconnectable
│   └── edge-types/
│       ├── index.ts                            # MODIFICAR — registry pattern + exports
│       ├── editable-edge.tsx                   # MODIFICAR — ler markers/handles persistidos
│       └── README.md                           # OPCIONAL — guia extensão (ou doc .cursor)
└── lib/flowchart/
    └── import-round-trip.test.ts               # NOVO — SCHM-03 Vitest
```

### Pattern 1: Edge Reconnect (EDGE-01)

**What:** Habilitar reconexão nativa RF arrastando extremidade da edge para outro handle.  
**When:** Sempre no editor AS-IS (não em `version-diff-canvas` readonly).

```typescript
// Source: https://reactflow.dev/examples/edges/reconnect-edge
import { reconnectEdge, type Connection, type Edge } from "@xyflow/react";

const onReconnect = useCallback(
  (oldEdge: Edge, newConnection: Connection) => {
    setEdges((eds) =>
      reconnectEdge(oldEdge, newConnection, eds, {
        shouldReplaceId: false, // Orchestra: preservar edge.id
      })
    );
    // Phase 7: undoHistory.push(currentJsonAfterReconnect)
  },
  [setEdges]
);

<ReactFlow
  edgesReconnectable
  onReconnect={onReconnect}
  reconnectRadius={12} // opcional; default RF ~10–20px
  /* ... */
/>
```

**Comportamento RF verificado** [CITED: reactflow.dev/examples/edges/reconnect-edge]:
- `edgesReconnectable` default `true`, mas reconnect só ativa com `onReconnect` definido
- Edge individual pode override via `edge.reconnectable: true | 'source' | 'target' | false`
- `EdgeUpdateAnchors` renderiza handles nas extremidades — **não requer código extra em `EditableEdge`**

### Pattern 2: EDGE_TYPES Registry (EDGE-02)

**What:** Mapa `EdgeTypes` centralizado; cada tipo = componente que usa `BaseEdge`.  
**When:** Todo edge type custom ou override de built-in.

```typescript
// Source: padrão existente src/components/processes/flowchart/editor/edge-types/index.ts
import type { EdgeTypes } from "@xyflow/react";
import { EditableEdge } from "./editable-edge";
// import { StepEdge } from "./step-edge"; // extensão futura sem tocar canvas.tsx

export const EDGE_TYPES: EdgeTypes = {
  smoothstep: EditableEdge,
  default: EditableEdge,
  bezier: EditableEdge,
  straight: EditableEdge,
  // step: StepEdge,  // Phase 8/10
};

/** Tipos persistidos válidos — single source para graphToReactFlow + changeEdgeType */
export const REGISTERED_EDGE_TYPES = Object.keys(EDGE_TYPES) as ReactFlowEdgeType[];
```

**Regra de extensão:** novo tipo = novo arquivo `*-edge.tsx` + uma linha em `EDGE_TYPES` + union em `ReactFlowEdgeType`. **Proibido** hardcodar switch de tipos em `canvas.tsx`.

### Pattern 3: Import Round-Trip v2 (SCHM-03)

**What:** `graphToReactFlow` emite edges já compatíveis com editor v2; serialização canvas não descarta campos.

**Defaults recomendados no import** (extractors permanecem geometry-only):

| Campo | Valor import default | Rationale |
|-------|---------------------|-----------|
| `type` | `"smoothstep"` (atual) ou inferido de geometria futura | Já implementado |
| `markerEnd` | `{ type: MarkerType.ArrowClosed }` ou string serializada `"arrowclosed"` | Direção de fluxo BPM |
| `data.kind` | `"exception"` se dashed | Já implementado |
| `sourceHandle` / `targetHandle` | omitido ou inferido quando Phase 7 tiver 4 handles | CONN-01 |
| `controlPoints` | omitido | Fase 10 |
| `version` | `2` após migrate | SCHM-01 |

**Serialização bidirecional** — extrair de `canvas.tsx`:

```typescript
// Source: derivado de canvas.tsx toRfEdges/toFlowEdge — mover para lib testável
export function toRfEdge(dto: ReactFlowEdge): Edge {
  return {
    id: dto.id,
    source: dto.source,
    target: dto.target,
    sourceHandle: dto.sourceHandle,
    targetHandle: dto.targetHandle,
    type: dto.type,
    label: dto.label,
    animated: dto.animated,
    markerEnd: dto.markerEnd ?? defaultMarkerEnd,
    markerStart: dto.markerStart,
    style: edgeStyleFromKind(dto.data.kind),
    data: dto.data,
  };
}

export function toFlowEdgeDto(rf: Edge): ReactFlowEdge {
  return {
    id: rf.id,
    source: rf.source,
    target: rf.target,
    sourceHandle: rf.sourceHandle ?? undefined,
    targetHandle: rf.targetHandle ?? undefined,
    type: (rf.type ?? "smoothstep") as ReactFlowEdgeType,
    label: typeof rf.label === "string" ? rf.label : undefined,
    animated: Boolean(rf.animated),
    markerEnd: serializeMarker(rf.markerEnd),
    markerStart: serializeMarker(rf.markerStart),
    data: rf.data as FlowEdgeData,
  };
}
```

**Round-trip SCHM-03 ≠ Mermaid round-trip:** `reactFlowToMermaid` permanece lossy para markers/CP (documentado em `round-trip.test.ts`). SCHM-03 valida **import JSON → canvas state → JSON persistido**.

### Anti-Patterns to Avoid

- **Duplicar edge no reconnect:** usar `addEdge` em vez de `reconnectEdge` — cria segunda edge ou falha silenciosa por dedup
- **Descartar campos v2 em `toFlowEdge`:** regressão SCHM-03 a cada autosave
- **Alterar extractors para markers:** viola arquitetura v1.0; enriquecimento só em `graphToReactFlow` [VERIFIED: `.planning/research/ARCHITECTURE.md`]
- **Toolbar hover + drag reconnect:** arrastar extremidade pode conflitar com label/toolbar — considerar `pointer-events` nos anchors (RF já usa camada separada)

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Update edge source/target on drag | Manual splice no array | `reconnectEdge` | Preserva rest props, handles, validação |
| Reconnect hit targets | Custom drag handles | `EdgeUpdateAnchors` (RF built-in) | Mantido pelo framework |
| Edge path SVG | Raw `<path>` sem util | `getSmoothStepPath` / `BaseEdge` | Positions/handles calculados pelo RF |
| Marker SVG defs | IDs ad hoc | `MarkerType` + `markerEnd` prop | Consistente com RF 12 |

## Common Pitfalls

### Pitfall 1: Edge ID muda após reconnect

**What goes wrong:** Com default `shouldReplaceId: true`, id vira `e-{source}-{target}-{handle}` — quebra referências e confunde diff de versões.  
**Why:** Default do util RF [CITED: `@xyflow/system` reconnectEdge].  
**How to avoid:** `{ shouldReplaceId: false }` sempre.  
**Warning signs:** Após reconnect, toolbar `data-testid=edge-toolbar-${id}` não encontra edge.

### Pitfall 2: Serialização lossy pós-import

**What goes wrong:** Import grava `markerEnd`; usuário abre canvas; primeiro autosave remove campo.  
**Why:** `toFlowEdge` atual copia só subset de campos (`canvas.tsx` L1036–1049).  
**How to avoid:** Módulo serialization + teste import→serialize→assert.  
**Warning signs:** JSON publicado perde chaves v2 presentes no output de `graphToReactFlow`.

### Pitfall 3: Reconnect sem handles suficientes

**What goes wrong:** Só handles Left/Right (`node-frame.tsx` L536–545); analista não reconecta por top/bottom.  
**Why:** CONN-01 é Phase 7, não implementado.  
**How to avoid:** Phase 9 plan deve **gate** critério de aceite “fluidez whiteboard” atrás de CONN-01 ou documentar limitação L/R.  
**Warning signs:** Reconnect só funciona horizontalmente.

### Pitfall 4: Undo não captura reconnect

**What goes wrong:** Ctrl+Z não desfaz reconexão.  
**Why:** `onReconnect` não chama `undoHistory.push`.  
**How to avoid:** Integrar com hook Phase 7 após `setEdges`.  
**Warning signs:** Histórico pula reconexões.

### Pitfall 5: Duplicata ao reconectar para mesma connection

**What goes wrong:** RF `addEdge` recusa duplicata; `reconnectEdge` substitui — OK. Misturar handlers causa estado inconsistente.  
**How to avoid:** Nunca chamar `onConnect` a partir de `onReconnect`.

## Code Examples

### onReconnect integrado ao canvas

```typescript
// Source: https://reactflow.dev/examples/edges/reconnect-edge + Orchestra shouldReplaceId
const onReconnect = useCallback(
  (oldEdge: Edge, newConnection: Connection) => {
    setEdges((eds) =>
      reconnectEdge(oldEdge, newConnection, eds, { shouldReplaceId: false })
    );
  },
  [setEdges]
);
```

### graphToReactFlow — edge v2 default

```typescript
// Source: extensão de src/lib/import/normalize/graph-to-reactflow.ts
import { MarkerType } from "@xyflow/react";

edges.push({
  id: edge.id,
  source: edge.source,
  target: edge.target,
  type: "smoothstep",
  label: branchLabel,
  animated: isDashed,
  markerEnd: MarkerType.ArrowClosed, // ou forma serializada acordada em SCHM-01
  data: edgeData,
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Edges estáticos pós-criação | `onReconnect` + drag anchors | RF v11+ [ASSUMED] | Sem Pro license |
| 2 handles L/R | 4 handles + `ConnectionMode.Loose` | Phase 7 planned | Reconnect omnidirecional |
| `version: 1` only | `version: 2` optional fields | Phase 7 planned | SCHM-03 |

**Deprecated/outdated:**
- Reimplementar reconnect manualmente — substituído por API RF 12 documentada

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Phase 7 define `ReactFlowJson.version = 2` literal | Dependency | Tipos divergentes entre fases |
| A2 | Markers serializados como string `"arrowclosed"` vs objeto RF — decisão Phase 7/8 | SCHM-03 | Double conversion bugs |
| A3 | `edgesReconnectable` default true suficiente sem prop explícita | EDGE-01 | Baixo — explícito é mais claro |
| A4 | Readonly canvases (`version-diff-canvas`) não precisam reconnect | EDGE-01 | Scope creep se habilitado |

## Open Questions (RESOLVED)

1. **Formato canônico de `markerEnd` no JSON persistido** — **DECISÃO:** string `"arrowclosed"` no JSON persistido (`reactflow_json`); runtime RF usa objeto via `deserializeMarker`; persistência via `serializeMarker`/`deserializeMarker` em `reactflow-edge-serialization.ts`.

2. **Inferir `sourceHandle`/`targetHandle` no import visual** — **DECISÃO:** omitir no import visual (`graphToReactFlow` não emite handles); preencher apenas após edição humana ou reconnect no canvas (requer handles Phase 7 CONN-01 para valor estável).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vitest/build | ✓ | 20+ | — |
| `@xyflow/react` | EDGE-01/02 | ✓ | ^12.10.2 | — |
| Vitest | Tests | ✓ | ^3.2.4 | — |
| PostgreSQL | Persist round-trip e2e | ✓ (dev) | — | Testes unitários sem DB |

**Missing dependencies with no fallback:** none (fase code-only)

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest ^3.2.4 |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run src/lib/flowchart/import-round-trip.test.ts src/lib/import/normalize/graph-to-reactflow.test.ts -x` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SCHM-03 | graphToReactFlow emite markerEnd + type v2 | unit | `npx vitest run src/lib/import/normalize/graph-to-reactflow.test.ts -x` | ✅ estender |
| SCHM-03 | toRfEdge/toFlowEdge preserva campos v2 | unit | `npx vitest run src/lib/flowchart/import-round-trip.test.ts -x` | ❌ Wave 0 |
| SCHM-03 | migrate + serialize idempotente | unit | `npx vitest run src/lib/flowchart/import-round-trip.test.ts -x` | ❌ Wave 0 |
| EDGE-01 | reconnectEdge preserva id com shouldReplaceId:false | unit | `npx vitest run src/lib/flowchart/reconnect-edge.test.ts -x` | ❌ Wave 0 |
| EDGE-02 | REGISTERED_EDGE_TYPES alinhado a EDGE_TYPES | unit | `npx vitest run src/components/processes/flowchart/editor/edge-types/edge-types.test.ts -x` | ❌ Wave 0 |
| EDGE-01 | drag reconnect UI | manual | Abrir processo importado, reconectar extremidade | manual-only |

### Sampling Rate

- **Per task commit:** `npx vitest run <files-touched>.test.ts -x`
- **Per wave merge:** `npm test`
- **Phase gate:** suite verde + checklist manual reconnect

### Wave 0 Gaps

- [ ] `src/lib/flowchart/reactflow-edge-serialization.ts` — helpers extraídos de canvas
- [ ] `src/lib/flowchart/import-round-trip.test.ts` — SCHM-03
- [ ] `src/lib/flowchart/reconnect-edge.test.ts` — wrapper/options Orchestra
- [ ] `src/components/processes/flowchart/editor/edge-types/edge-types.test.ts` — registry keys
- [ ] Estender `graph-to-reactflow.test.ts` — asserts `markerEnd`, `version: 2`

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no (sem rotas novas) | — |
| V5 Input Validation | yes | Validar `reactflow_json` shape na API existente; edges com source/target ∈ nodes |
| V6 Cryptography | no | — |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| JSON malformado no autosave | Tampering | API valida estrutura; tipos TS strict |
| Edge órfã source/target inválido | Tampering | `isValidConnection` RF + validação server-side existente |

## Files to Create / Modify

| Path | Action | Req |
|------|--------|-----|
| `src/components/processes/flowchart/editor/canvas.tsx` | Add `onReconnect`, optional `reconnectRadius`; wire undo | EDGE-01 |
| `src/lib/flowchart/reactflow-edge-serialization.ts` | **Create** — `toRfEdge(s)`, `toFlowEdgeDto`, marker helpers | SCHM-03 |
| `src/lib/import/normalize/graph-to-reactflow.ts` | Add v2 edge defaults (`markerEnd`, bump version) | SCHM-03 |
| `src/types/flowchart.ts` | Extend `ReactFlowEdge` (if Phase 7 not done — coordinate) | SCHM-03 |
| `src/components/processes/flowchart/editor/edge-types/index.ts` | Export `REGISTERED_EDGE_TYPES`, document extension | EDGE-02 |
| `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` | Consume persisted markers; no hover-only conflicts with reconnect | EDGE-02 |
| `src/lib/flowchart/import-round-trip.test.ts` | **Create** | SCHM-03 |
| `src/lib/import/normalize/graph-to-reactflow.test.ts` | Extend assertions | SCHM-03 |
| `.cursor/docs/lib/import/normalizer.md` | Update v2 edge fields | SCHM-03 |

**Out of scope (other phases):** `node-frame.tsx` handles (Phase 7), marker UI (Phase 8), `edge-paths.ts` CP (Phase 10).

## Sources

### Primary (HIGH confidence)
- `@xyflow/react` ^12.10.2 installed — `onReconnect`, `reconnectEdge`, `edgesReconnectable` in `dist/esm/types/component-props.d.ts`
- `@xyflow/system` — `reconnectEdge` implementation with `shouldReplaceId` default
- Codebase: `canvas.tsx`, `edge-types/`, `graph-to-reactflow.ts`, `flowchart.ts`

### Secondary (MEDIUM confidence)
- [React Flow — Reconnect Edge example](https://reactflow.dev/examples/edges/reconnect-edge) — official pattern
- `.planning/research/ARCHITECTURE.md` — import enrichment boundary
- `.planning/phases/10-path-editavel-proximity-connect/10-RESEARCH.md` — downstream deps

### Tertiary (LOW confidence)
- Stack.md marker serialization as string — pending Phase 7 lock

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — API verificada no node_modules + docs oficiais
- Architecture: HIGH — codebase audit + ARCHITECTURE.md alinhado
- Pitfalls: HIGH — `shouldReplaceId` e serialização lossy confirmados no código

**Research date:** 2026-06-23  
**Valid until:** 2026-07-23 (RF 12 API estável)

## RESEARCH COMPLETE

**Phase:** 9 — Edges Reconectáveis + Round-Trip Import  
**Confidence:** HIGH

### Key Findings

- EDGE-01 resolve-se com `onReconnect` + `reconnectEdge({ shouldReplaceId: false })` — sem código custom de drag anchors
- EDGE-02 já tem registry; falta formalizar extensão e alinhar `REGISTERED_EDGE_TYPES` com import/serializer
- SCHM-03 é serialização + `graphToReactFlow` defaults — extractors inalterados
- Phase 7 é hard dependency para tipos v2, migrate, handles 4 lados e undo em reconnect
- `toFlowEdge` atual é lossy — principal bug de round-trip a corrigir

### File Created

`.planning/phases/09-edges-reconect-veis-round-trip-import/09-RESEARCH.md`

### Ready for Planning

Research complete. Planner can now create PLAN.md files.
