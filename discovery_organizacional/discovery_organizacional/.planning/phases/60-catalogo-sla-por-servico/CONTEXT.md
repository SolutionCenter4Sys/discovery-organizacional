# Phase 60: Catálogo — SLA por serviço - Context

**Gathered:** 2026-07-30
**Status:** Ready for planning
**Azure:** [#10594](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/10594)

<domain>
## Phase Boundary

Cada serviço declara SLA tipado (valor + unidade) com texto opcional; o catálogo e a demanda exibem o SLA; a UI da demanda mostra indicador de estouro. Sem regra na FSM de `tokens_demands`. Um SLA por serviço-pai nesta fase, com modelo preparado para herança em subserviços (999.4).

</domain>

<decisions>
## Implementation Decisions

### Papel do SLA
- **D-01:** SLA é **informativo + indicador de estouro** na UI da demanda. Não bloqueia nem altera status na FSM de tokens.
- **D-02:** Fora de escopo: chargeback, ITSM externo, severidade P1/P2.

### Modelo de dados
- **D-03:** Campos tipados: `sla_valor` + `sla_unidade` (ex.: horas úteis / dias corridos — planner fecha enum) + `sla_text` opcional para notas.
- **D-04:** Migrar/legado: `sla_text` existente permanece; novos campos tipados podem ser null até o analista preencher.

### Granularidade
- **D-05:** Um SLA por serviço nesta fase (UI só no serviço “pai”).
- **D-06:** Modelo deve **preparar herança** para subserviço (999.4) — ex. filho pode sobrescrever ou herdar; sem UI de override nesta fase.

### Auditoria
- **D-07:** Usar `catalog_service_audit` existente (update genérico). Sem evento dedicado `sla_changed`.

### Claude's Discretion
- Enum exato de `sla_unidade` e como calcular “estouro” (clock start: criação da demanda? status `em_andamento`?) — escolher o mais simples e documentar.
- Snapshot do SLA na demanda no momento da abertura vs. sempre ler o serviço atual — preferir snapshot se evitar mudança retroativa silenciosa; discretionary.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Domínio
- `src/types/catalog.ts` — `CatalogService.sla_text`
- `src/types/tokens.ts` — demanda / FSM
- `src/lib/db/tokens-queries.ts` — CRUD demandas
- `src/components/catalog/catalog-services-tab.tsx` — CRUD serviço
- `.cursor/docs/integrations/agent-catalog-tickets-handoff.md` — fluxo demanda
- `.planning/phases/999.4-catalogo-subservicos-triagem/CONTEXT.md` — herança futura (ainda em discuss)
- `.planning/ROADMAP.md` — Phase 999.1

### Azure
- Work item #10594

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `sla_text` já no schema/tipos — manter como notas
- Audit de serviços no catálogo (padrão update)

### Established Patterns
- Catálogo always-on; Tokens feature-flagged — indicador de estouro só faz sentido com demanda Tokens ON

### Integration Points
- Exibir SLA no detalhe do serviço + card/detalhe da demanda
- Cálculo de estouro client ou server — planner decide

</code_context>

<specifics>
## Specific Ideas

Indicador de estouro na demanda é desejado já nesta fase (não só “mostrar o texto”).

</specifics>

<deferred>
## Deferred Ideas

- Regra FSM / bloqueio por SLA
- SLA por complexidade P/M/G no mesmo serviço
- UI de override de SLA no subserviço (999.4)
- Evento de audit dedicado `sla_changed`

</deferred>

---

*Phase: 60-catalogo-sla-por-servico · was 999.1*
*Context gathered: 2026-07-30*
