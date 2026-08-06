# Phase 63: Catálogo — Subserviços e triagem - Context

**Gathered:** 2026-07-30
**Status:** Ready for planning
**Azure:** [#10597](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/10597)

<domain>
## Phase Boundary

Introduzir hierarquia **1 nível** (serviço-pai → subserviços). Pai é agrupador (sem P/M/G). Filhos carregam complexidade, custo e atributos operacionais. Classify indexa pai **e** filhos (match pode cair no filho). Na abertura, triagem guia a escolha do subserviço; tokens debitam o `custo_tokens` do filho selecionado (fallback no pai). Reutiliza form soft+snapshot (999.2), herança de SLA (999.1) e entregáveis (999.3) conforme plan.

</domain>

<decisions>
## Implementation Decisions

### Modelo
- **D-01:** Profundidade máxima = **1 nível** (sem árvore N).
- **D-02:** Complexidade P/M/G **somente nos filhos**; pai sem P/M/G (agrupador de navegação/catálogo).

### Classify
- **D-03:** Pai e filhos indexados (compose/embeddings/FTS). Match pode retornar filho diretamente.

### Tokens
- **D-04:** Débito usa `custo_tokens` do **subserviço selecionado**; se null, fallback no custo do pai.
- **D-05:** Demanda deve referenciar o subserviço escolhido (além/em vez do pai — planner define FK shape: `service_id` = filho + `parent_service_id` opcional, etc.).

### Triagem UX
- **D-06:** Fluxo pós-classify / na abertura: perguntas/form (999.2) → escolha explícita de subserviço/complexidade alinhada aos filhos cadastrados.
- **D-07:** Herança: SLA e entregáveis — filho pode herdar do pai ou ter próprios (alinhar 999.1 D-06 e 999.3); default herdar se não sobrescrito.

### Claude's Discretion
- `parent_service_id` nullable na mesma tabela vs. tabela dedicada.
- Como a UI lista pais vs. expandir filhos no catálogo.
- Se match no pai obriga step de triagem antes de criar demanda.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `src/types/catalog.ts` — serviço flat + complexidade
- `src/lib/catalog/compose-service-document.ts` — indexação
- `src/lib/catalog/classify-request.ts` — classify
- `src/lib/db/tokens-queries.ts` — débito / demanda
- `.planning/phases/999.1-catalogo-sla-por-servico/CONTEXT.md`
- `.planning/phases/999.2-catalogo-formulario-qualificacao/CONTEXT.md`
- `.planning/phases/999.3-catalogo-multiplos-entregaveis/CONTEXT.md`
- `.cursor/docs/integrations/agent-catalog-tickets-handoff.md`
- `.planning/ROADMAP.md` — Phase 999.4
- Azure #10597

</canonical_refs>

<code_context>
## Existing Code Insights

### Established Patterns
- Serviço flat com `complexidade` P/M/G no próprio registro
- Classify → `POST /tokens/demands` com `service_id`

### Integration Points
- Catálogo CRUD (pai + filhos), classify, tokens ledger, analytics (facade dual)

</code_context>

<specifics>
## Specific Ideas

Âncora do milestone: catálogo navegável (pais) + execução precisa (filhos + custo).

</specifics>

<deferred>
## Deferred Ideas

- Árvore N níveis
- Pai com P/M/G próprio
- Classify só em filhos (pai nunca match)
- Débito sempre no pai

</deferred>

---

*Phase: 63-catalogo-subservicos-triagem · was 999.4*
*Context gathered: 2026-07-30*
