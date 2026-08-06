# Phase 12 Research — Conexões Livres + Persistência Migrate

**Researched:** 2026-06-24  
**Phase:** 12 — Conexões Livres + Persistência Migrate  
**Requirements:** CONN-03, SCHM-04  
**Depends on:** Phases 7–11 (schema v2, proximity connect, subflows/extent)

---

## Phase Goal (from ROADMAP)

Analista conecta livremente o mesmo par de nós quantas vezes precisar; dados v2 sobrevivem reload sem perda silenciosa.

**Success criteria:**
1. 2+ edges entre os mesmos dois nós sem a segunda conexão ser ignorada
2. Proximity connect também permite múltiplas edges no mesmo par
3. Após save/reload, `controlPoints`, `edgePathMode` e `extent: "parent"` permanecem intactos
4. Vitest cobre multi-edge e migrate round-trip (sem regressão SCHM-01/02)

---

## CONN-03: Duplicate Edge Guard (blocker)

### Root cause

| Local | Arquivo | Comportamento atual |
|-------|---------|---------------------|
| Manual connect | `canvas.tsx` ~542–546 | `eds.some(e => e.source === connection.source && e.target === connection.target)` → retorna `eds` sem adicionar |
| Proximity | `use-proximity-connect.ts` ~21–27, 58–59 | `edgePairExists` bloqueia mesmo par; `sourceId === target.nodeId` bloqueia self-loop |

`ConnectionMode.Loose` já está ativo — o bloqueio é **apenas** policy de app, não limitação do React Flow.

### Abordagem recomendada

1. **Remover** guard de par duplicado em `onConnect` — sempre `addEdge` com ID `e-{source}-{target}-{Date.now()}`.
2. **Remover** `edgePairExists` e early-return em `tryConnect`; **remover** guard `sourceId === target.nodeId` (self-loop permitido per CONTEXT D-01).
3. **Extrair** helper puro `appendHumanEdge(edges, connection)` em `src/lib/flowchart/connect-edge.ts` para testes Vitest sem montar canvas (padrão `reconnect-edge.test.ts`, Phase 9).

### Pitfalls

| Pitfall | Mitigação |
|---------|-----------|
| IDs colidem se `Date.now()` igual | Timestamp + índice ou `crypto.randomUUID()` fallback — manter padrão existente com timestamp |
| Proximity cria edge duplicada a cada drag-stop | Comportamento desejado quando analista repete gesto; handles distintos possíveis |
| Self-loop visual estranho | Aceito — sem validação source≠target (CONTEXT) |

---

## SCHM-04: Round-trip Migrate

### Estado atual (pós Phase 7–11)

| Campo | migrate | toRfEdges / toFlowEdge | Gap |
|-------|---------|------------------------|-----|
| `extent: "parent"` | ✓ `migrateNode` | ✓ `toRfNodes` / `toFlowNode` | Falta teste round-trip `toFlowNode` |
| `controlPoints` | ✓ top-level ou em `data` | ✓ promove para top-level em `toFlowEdge` | Coberto parcialmente |
| `edgePathMode` | ✓ idem | ✓ idem | Coberto parcialmente |
| `labelOffset` | ✗ ausente | ✗ ausente | **Scaffold Wave 2** — tipo + migrate + serialization |

### Abordagem recomendada

1. **`src/types/flowchart.ts`**: adicionar `labelOffset?: { x: number; y: number }` em `ReactFlowEdge` (e opcionalmente `FlowEdgeData` espelhando `controlPoints`).
2. **`migrate-reactflow-json.ts`**: em `migrateEdge`, copiar `labelOffset` de top-level ou `data.labelOffset` (mesmo padrão de `controlPoints`).
3. **`reactflow-serialization.ts`**: em `toRfEdges`, hidratar `labelOffset` em `data`; em `toFlowEdge`, promover para top-level e strip de `data` persistido.
4. **Testes**: estender `migrate-reactflow-json.test.ts` e `reactflow-serialization.test.ts` com ciclo completo `stored → toRfEdges → toFlowEdge → migrateReactFlowJson`; novo caso `extent` via `toFlowNode`; **não alterar** asserts SCHM-01/02 existentes.

### Pitfalls

| Pitfall | Mitigação |
|---------|-----------|
| `labelOffset` só em `data` após reload legado | migrateEdge lê ambos top-level e data |
| UI drag de label (Phase 14) | Apenas scaffold aqui — default `undefined` |
| Zero SQL | Apenas JSON migrate em runtime (CONTEXT) |

---

## Architectural Responsibility Map

| Tier | Módulo | Responsabilidade Phase 12 |
|------|--------|---------------------------|
| Lib pura | `connect-edge.ts` | Política de append edge (CONN-03) |
| Lib pura | `migrate-reactflow-json.ts` | Normalização v2 incl. labelOffset |
| Lib pura | `reactflow-serialization.ts` | Round-trip persist ↔ runtime |
| Hook | `use-proximity-connect.ts` | Remover guard duplicata |
| UI | `canvas.tsx` | `onConnect` delega helper, sem guard |
| Types | `flowchart.ts` | `labelOffset` scaffold |

---

## Validation Architecture

| Dimensão | Cobertura | Artefato |
|----------|-----------|----------|
| Multi-edge connect | Vitest unit | `connect-edge.test.ts` |
| Proximity sem guard | Vitest unit | `use-proximity-connect.test.ts` (extend) |
| Migrate round-trip | Vitest unit | `migrate-reactflow-json.test.ts` |
| Serialization round-trip | Vitest unit | `reactflow-serialization.test.ts` |
| Regressão SCHM-01/02 | Suite existente | asserts inalterados |
| E2E humano | Manual pós-exec | UAT item 7 (CONN-03) |

**Comando de verificação fase:** `npm test -- src/lib/flowchart/connect-edge.test.ts src/hooks/use-proximity-connect.test.ts src/lib/flowchart/migrate-reactflow-json.test.ts src/lib/flowchart/reactflow-serialization.test.ts`

---

## Package Legitimacy Audit

Nenhum pacote novo — apenas código interno e Vitest existente.

---

## Out of Scope

- `labelOffset` drag UI (Phase 14 / EDGE-09)
- Handles hover-only (Phase 13)
- Migração SQL

---

*Phase: 12-conex-es-livres-persist-ncia-migrate*
