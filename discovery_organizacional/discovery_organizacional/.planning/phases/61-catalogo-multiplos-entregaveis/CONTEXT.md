# Phase 61: Catálogo — Múltiplos entregáveis de valor - Context

**Gathered:** 2026-07-30
**Status:** Ready for planning
**Azure:** [#10596](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/10596)

<domain>
## Phase Boundary

Serviço passa a ter N entregáveis de valor como entidade de primeira classe (tabela filha), cada um com nome, descrição, métrica/unidade opcional, `custo_tokens` próprio e SLA opcional (herda do serviço se vazio). Migração a partir de `entregavel_valor` / `entregaveis_totais`.

</domain>

<decisions>
## Implementation Decisions

### Persistência
- **D-01:** Tabela filha SQL `catalog_service_deliverables` (ou nome equivalente). Não JSONB no serviço como fonte de verdade.

### Custo / tokens
- **D-02:** Cada entregável tem `custo_tokens` próprio (base para débito futuro). Impacto em Tokens/ledger fica para o planner alinhar com `tokens_demands` — nesta fase pelo menos persistir e expor no CRUD/UI.

### Campos por linha
- **D-03:** `nome` + `descricao` + `metrica`/`unidade` opcional + ordenação.

### SLA por entregável
- **D-04:** Campo SLA opcional por linha; se vazio, **herda** do SLA tipado do serviço (999.1).
- **D-05:** Deprecar uso de `entregavel_valor` único após migração (texto legado → 1ª linha ou split documentado no plan).

### Claude's Discretion
- Como agregar custo na demanda quando há N entregáveis (soma vs. seleção); se `custo_tokens` do serviço-pai permanece como fallback/total. Documentar no plan.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `src/types/catalog.ts` — `entregavel_valor`, `entregaveis_totais`
- `src/lib/db/catalog-services-queries.ts` — CRUD serviço
- `src/components/catalog/catalog-services-tab.tsx` — formulário
- `.planning/phases/999.1-catalogo-sla-por-servico/CONTEXT.md` — SLA tipado + herança
- `.cursor/docs/integrations/agent-catalog-tickets-handoff.md`
- `.planning/ROADMAP.md` — Phase 999.3
- Azure #10596

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `entregaveis_totais` jsonb frouxo — candidato a migração one-shot para tabela filha
- Padrão audit em create/update de serviço

### Integration Points
- Catálogo CRUD, classify preview, demanda Tokens (exibir entregáveis + custos)
- Compose/search: decidir se entregáveis entram no `search_text` (discretionary — preferir sim, nome+descrição)

</code_context>

<specifics>
## Specific Ideas

Entregáveis são entidade de valor + custo, não só documentação.

</specifics>

<deferred>
## Deferred Ideas

- Débito automático no ledger por entregável (pode ser follow-up Tokens)
- UI de seleção parcial de entregáveis na abertura do ticket (se não couber no V1 desta fase)

</deferred>

---

*Phase: 61-catalogo-multiplos-entregaveis · was 999.3*
*Context gathered: 2026-07-30*
