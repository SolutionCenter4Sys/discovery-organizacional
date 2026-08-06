# Phase 12: Conexões Livres + Persistência Migrate - Context

**Gathered:** 2026-06-24
**Status:** Ready for planning
**Mode:** Smart discuss (autonomous — all areas accepted)

<domain>
## Phase Boundary

Analista conecta livremente o mesmo par de nós quantas vezes precisar; dados v2 sobrevivem reload sem perda silenciosa. Blocker CONN-03 (guard de duplicata) + tech debt SCHM-04 (round-trip migrate).

</domain>

<decisions>
## Implementation Decisions

### Multi-edge policy (CONN-03)
- Remover guard `eds.some(source+target)` em `onConnect` (`canvas.tsx` linhas ~542–546)
- Manter IDs `e-{source}-{target}-{Date.now()}` para novas edges
- Remover `edgePairExists` em `use-proximity-connect.ts` — proximity também permite múltiplas edges no mesmo par
- Permitir self-loop (source=target) — sem validação source≠target

### Round-trip migrate (SCHM-04)
- Preservar round-trip: `controlPoints`, `edgePathMode`, `extent: "parent"`, scaffold opcional `labelOffset`
- Implementar em `migrate-reactflow-json.ts` + `reactflow-serialization.ts` / `reactflow-edge-serialization.ts`
- `labelOffset` opcional na Wave 2 — default undefined, backward-compatible
- Zero migração SQL — apenas JSON migrate em runtime

### Testes
- Vitest: multi-edge same-pair (CONN-03) — lógica de connect sem guard
- Estender `migrate-reactflow-json.test.ts` + `reactflow-serialization.test.ts` para SCHM-04
- Regressão SCHM-01/02: suite existente sem alterar asserts
- Fixtures JSON inline (padrão fases 7–11)

### Claude's Discretion
- Extrair helper de criação de edge se reduzir duplicação entre `onConnect` e proximity
- Ordem exata dos campos no migrate — seguir padrão existente em `migrateNode`/`migrateEdge`

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `canvas.tsx` — `onConnect` com guard de duplicata a remover; já gera ID com timestamp
- `use-proximity-connect.ts` — `edgePairExists` bloqueia mesmo par; `tryConnect` chama `onConnect`
- `migrate-reactflow-json.ts` — `migrateReactFlowJson`, `CURRENT_REACTFLOW_JSON_VERSION = 2`
- `reactflow-serialization.ts` — `toFlowNode`/`toFlowEdge`, `stripUiEphemeralFields`
- `reactflow-edge-serialization.ts` — serialização de edges v2
- Testes: `migrate-reactflow-json.test.ts`, `reactflow-serialization.test.ts`, `import-round-trip.test.ts`

### Established Patterns
- Schema v2 com migrate em load (não SQL)
- Testes Vitest com fixtures inline
- `ConnectionMode.Loose` já ativo no canvas

### Integration Points
- Autosave via `use-flow-autosave` / `use-flow-draft` persiste `reactflow_json`
- `flowchart-queries.ts` lê/grava JSON no PostgreSQL

</code_context>

<specifics>
## Specific Ideas

UAT item 7 — analista não consegue criar segunda edge entre mesmo par. Tech debt v2.0 audit: reload perde controlPoints/extent.

</specifics>

<deferred>
## Deferred Ideas

- `labelOffset` drag UI fica na Phase 14 (EDGE-09) — aqui só scaffold no schema/migrate
- Handles hover-only fica na Phase 13

</deferred>
