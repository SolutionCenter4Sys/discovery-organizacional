# Phase 55: Módulo Tokens — Schema + Flag + CRUD - Context

**Gathered:** 2026-07-20
**Status:** Ready for planning
**Mode:** Autonomous + research answers locked

<domain>
## Phase Boundary
Módulo Tokens feature-flagged: capacity por área/mês, demands FSM, ledger append-only, saldo via VIEW. Catálogo nunca JOIN tokens.
</domain>

<decisions>
## Implementation Decisions (user-confirmed)

### Research answers
1. Capacidade mensal **por área** (`area_id` + `YYYY-MM`)
2. Unidade: só **`custo_tokens` inteiro**
3. Tabela mínima **`tokens_demands`** nesta fase
4. Saldo via **VIEW** a partir do ledger (sem tabela balances mutável)
5. Migration **`023_tokens_module.sql`**

### Flag & API
- Server: `isTokensModuleEnabled()` — rotas `/api/tokens/*` → 404 se OFF
- Nav: esconde `/tokens` se `!NEXT_PUBLIC_TOKENS_MODULE_ENABLED` (cosmético)
- Reusa stub Phase 52 em `src/lib/tokens/feature.ts`

### FSM demanda
- `criada` → criar: sem ledger
- `priorizada` → reserva (usa `custo_tokens` do serviço ou valor informado)
- `executada` → sem lançamento extra
- `concluida` → debito + estorno da reserva
- `cancelada` (se havia reserva) → estorno
- Overdraft: UI badge; rotas nunca 4xx por saldo

### Claude's Discretion
- UI /tokens: tabs Capacidade | Demandas | Saldo
- Naming colunas ledger

</decisions>

<code_context>
## Existing Code Insights
- `isTokensModuleEnabled` em `src/lib/tokens/feature.ts`
- `catalog_services.custo_tokens`
- Sidebar em `src/components/layout/sidebar.tsx`

</code_context>

<specifics>
User: 1A 2A 3A 4A
</specifics>

<deferred>
Showback granularidade (área vs responsável) → Phase 57
</deferred>
