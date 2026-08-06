# Phase 59: Catálogo — Palavras-chave - Context

**Gathered:** 2026-07-30
**Status:** Ready for planning
**Azure:** [#10598](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/10598)

<domain>
## Phase Boundary

Renomear o conceito de produto “frases de gatilho” para **palavras-chave** na UI e nos contratos de API/docs voltados ao analista, sem alterar a coluna SQL nem o pipeline de classify/embeddings. Dados existentes permanecem intactos.

</domain>

<decisions>
## Implementation Decisions

### Schema e persistência
- **D-01:** Coluna SQL permanece `frases_gatilho`. Sem migration de rename. Sem dual-read / alias de coluna.
- **D-02:** Rename é de produto: labels UI, payloads de API tipados/docs (ex. campo exposto como `palavras_chave` no JSON **ou** manter chave JSON `frases_gatilho` com label “Palavras-chave” — planner escolhe o menor breakage; preferência do usuário: **só UX/API de produto**, não schema).

### Classify / search index
- **D-03:** Keywords entram no `search_text` / `content_hash` pelo **mesmo pipeline** de hoje (`compose-service-document` + sync). Sem normalização extra (lowercase/acentos/dedupe) nesta fase.

### Limites e migração
- **D-04:** Sem limite rígido (nem soft) de keywords por serviço.
- **D-05:** Valores legados: manter como estão — só muda o label; sem split/normalização automática.

### Claude's Discretion
- Texto do label no compose (`Gatilhos:` → `Palavras-chave:`) e se o rename no JSON client usa alias ou só label na UI — escolher o caminho com menor risco de quebrar o handoff do agente / `supabase-queries`.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Domínio catálogo / classify
- `src/types/catalog.ts` — `CatalogService.frases_gatilho`
- `src/lib/catalog/compose-service-document.ts` — composição `Gatilhos:` no documento de busca
- `src/lib/catalog/sync-service-search-index.ts` — sync `search_text` / `content_hash` / embeddings
- `src/components/catalog/catalog-services-tab.tsx` — UI textarea de gatilhos
- `.cursor/docs/integrations/agent-catalog-tickets-handoff.md` — contrato agente (não quebrar classify)
- `.planning/ROADMAP.md` — Phase 999.5 backlog entry

### Azure
- Work item #10598 — escopo de negócio

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `composeServiceDocument` / `syncServiceSearchIndex` — já consomem `frases_gatilho[]`
- `splitLines` no formulário de catálogo — entrada multilinha → array

### Established Patterns
- Arrays de string no serviço via textarea (uma por linha)
- Soft-delete / audit de serviços já existentes — não reabrir nesta fase

### Integration Points
- CRUD `/api/catalog/services` + classify + embeddings reindex on update

</code_context>

<specifics>
## Specific Ideas

Preferência explícita: **rename de produto, zero churn de schema/dados**. Quick win do pacote.

</specifics>

<deferred>
## Deferred Ideas

- Normalização (lowercase, strip acentos, dedupe) — fora desta fase (usuário escolheu pipeline idêntico)
- Rename coluna SQL `palavras_chave` — rejeitado
- Limite de keywords — rejeitado

</deferred>

---

*Phase: 59-catalogo-palavras-chave · was 999.5*
*Context gathered: 2026-07-30*
