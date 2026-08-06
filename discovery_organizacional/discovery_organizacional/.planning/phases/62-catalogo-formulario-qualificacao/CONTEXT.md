# Phase 62: Catálogo — Formulário de qualificação - Context

**Gathered:** 2026-07-30
**Status:** Ready for planning
**Azure:** [#10595](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/10595)

<domain>
## Phase Boundary

Evoluir `perguntas_qualificacao: string[]` para formulário tipado (text/select/boolean/number, required) no serviço; render no fluxo de abertura de demanda; persistir **snapshot** do schema + respostas na demanda. Criação permitida com qualificação incompleta (soft), marcada explicitamente. Editor no catálogo: builder leve shadcn com foco em UX de qualidade e consistência.

</domain>

<decisions>
## Implementation Decisions

### Validação / bloqueio
- **D-01:** Soft gate — `POST /tokens/demands` **permite** criar mesmo com required faltando; demanda fica marcada como **qualificação incompleta** (campo/status auxiliar — planner define shape).

### Versionamento
- **D-02:** Na abertura, gravar **snapshot** do schema do formulário + respostas na demanda. Mudanças posteriores no serviço não reescrevem demandas antigas.

### Tipos V1
- **D-03:** `text` | `select` | `boolean` | `number`. Sem multi-select nesta fase.

### UI / experiência
- **D-04:** Builder leve com componentes shadcn existentes (não JSON bruto power-user; não lista mínima “tipo por linha” sem polish).
- **D-05:** Prioridade explícita do produto: **experiência do usuário, qualidade percebida e consistência visual** com o restante do Orchestra (catálogo + Tokens).

### Claude's Discretion
- Shape exato do flag “qualificação incompleta” (coluna vs. derivado das respostas).
- Persistência: coluna JSONB na demanda vs. tabela irmã — escolher o mais simples alinhado a tokens_demands.
- Migração: `perguntas_qualificacao` string[] → campos text required no schema novo.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `src/types/catalog.ts` — `perguntas_qualificacao`
- `src/types/tokens.ts` — `TokensDemand`
- `src/lib/db/tokens-queries.ts` — create/update demanda
- `src/components/catalog/catalog-services-tab.tsx` — editor atual (textarea)
- `src/app/tokens/page.tsx` — UI Tokens
- `.cursor/docs/integrations/agent-catalog-tickets-handoff.md` — fluxo classify → demand
- `.planning/phases/999.4-catalogo-subservicos-triagem/CONTEXT.md` — triagem pode reusar form
- `.planning/ROADMAP.md` — Phase 999.2
- Azure #10595

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- shadcn `Input`, `Select`, `Checkbox`/`Switch`, `Label`, `Button`
- Padrão de formulários do catálogo e Tokens

### Integration Points
- CRUD serviço (schema do form)
- Fluxo classify → abertura demanda (agente + UI)
- Analytics futuros: campos nomeados no snapshot

</code_context>

<specifics>
## Specific Ideas

Usuário pediu foco em **experiência, qualidade e consistência** no builder e no fill do formulário — não aceitar UI “técnica”/crua.

</specifics>

<deferred>
## Deferred Ideas

- Multi-select
- Branching condicional entre campos
- Hard block na API
- Version number explícito no serviço (snapshot na demanda cobre o caso)

</deferred>

---

*Phase: 62-catalogo-formulario-qualificacao · was 999.2*
*Context gathered: 2026-07-30*
