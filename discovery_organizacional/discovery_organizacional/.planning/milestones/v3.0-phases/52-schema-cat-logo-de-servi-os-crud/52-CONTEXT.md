# Phase 52: Schema Catálogo de Serviços + CRUD - Context

**Gathered:** 2026-07-20
**Status:** Ready for planning
**Mode:** Autonomous smart discuss — decisões auto-aceitas (fase bem definida no ROADMAP + AI-SPEC; usuário pediu pausa só em research/críticas)

<domain>
## Phase Boundary

Entregar o dicionário de serviços por área (CAT-01..06): migration `020_catalog_services.sql`, queries, API CRUD, tab "Serviços" em `/catalog`, auditoria quem/quando/diff. Sem embeddings/compose (Phase 53), sem classify (54), sem módulo Tokens real (55) — apenas coluna nullable `custo_tokens` + stub de flag para omitir no payload.

</domain>

<decisions>
## Implementation Decisions

### Schema & Soft-delete
- Seguir sketch AI-SPEC §4.2: `catalog_services` + `catalog_service_systems` + `catalog_service_processes`
- Soft-delete via `ativo=false` (sem DELETE físico na API)
- Colunas TokenLab E2: `tipo_servico`, `entregavel_valor`, `nome`, `descricao`, `complexidade` (P/M/G), `complexidade_label`, `frases_gatilho` TEXT[], `perguntas_qualificacao` TEXT[], `parametros`/`entregaveis_totais` JSONB, `sla_text`, `ativo`
- `custo_tokens INT NULL` desde a migration; API omite/nulifica quando Tokens OFF
- `search_text` / `search_tsv` / `content_hash` criados na migration (defaults vazios) — populate fica na Phase 53
- Tabela `catalog_service_embeddings` **fora** desta fase (Phase 53) — evita extensão `vector` bloquear CRUD
- Extensão `pg_trgm` pode ser criada já (útil p/ filtros); `vector` só na 53

### Auditoria (CAT-06)
- Tabela `catalog_service_audit` (ou `catalog_services_audit`): `id`, `organization_id`, `service_id`, `actor_user_id`, `action` (`create`|`update`|`soft_delete`), `before_json`, `after_json`, `created_at`
- Diff = snapshot before/after JSONB; gravar na mesma transação da mutação
- Actor = user da sessão `requireAuth`

### API & Flag Tokens stub
- Rotas espelhando áreas/sistemas: `GET/POST /api/catalog/services`, `GET/PATCH/DELETE /api/catalog/services/[id]`
- DELETE = soft-delete (`ativo=false`), não hard delete
- `requireAuth` com roles `admin`|`analista`
- Stub `isTokensModuleEnabled()` (env `TOKENS_MODULE_ENABLED`, padrão false) — Phase 55 formaliza; Phase 52 só usa para strip de `custo_tokens`
- Filtros list: `area_id`, `tipo_servico`, `complexidade`, `ativo`
- Vinculação N:N via body/`system_ids`/`process_ids` no create/update ou endpoints dedicados — preferir arrays no PATCH/POST (padrão simples)

### UI Tab Serviços
- Nova tab em `/catalog` seguindo padrão de `CatalogSystemsTab` / `CatalogAreasTab`
- Listagem com filtros (área, tipo, complexidade, ativo) + dialog create/edit
- Multi-select sistemas e processos
- Campo `custo_tokens` oculto quando Tokens OFF
- Copy da página atualiza para mencionar serviços

### Claude's Discretion
- Naming exato do arquivo de audit, validadores Zod/helpers, densidade visual da tab (alinhar a tabs existentes)
- Se incluir ou não parâmetros/SLA no form V1 (campos no schema sim; UI mínima aceitável se cobrir success criteria TokenLab E2 listados)

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/lib/db/catalog-queries.ts` — padrão CRUD + `getOrganizationId()` + whitelist PATCH
- `src/app/api/catalog/{areas,systems,responsibles}/` — Route Handlers + tests
- `src/components/catalog/catalog-*-tab.tsx` — UI tabs
- `src/lib/catalog/catalog-validators.ts` — validação nomes/UUID
- `src/types/catalog.ts` — tipos de domínio
- Feature flag pattern: `isMiroFeatureEnabled()` (espelhar para Tokens stub)

### Established Patterns
- SQL só em `src/lib/db/*-queries.ts`; client via `supabase-queries.ts` → `/api/*`
- Soft patterns e `requireAuth` em rotas
- Migrations canônicas em `db/migrations/` via `npm run migrate`
- Vitest nos módulos de query e route

### Integration Points
- Tab em `src/app/catalog/page.tsx`
- Docs `.cursor/docs/` se exports/rotas públicas mudarem (pode ficar p/ Phase 58 polish se escopo apertar; preferir atualizar na entrega da API)

</code_context>

<specifics>
## Specific Ideas

- Fonte canônica de schema: `.planning/research/v3.0-catalog-ai-storage/AI-SPEC.md` §4.2
- Acoplamento inegociável: Catálogo nunca faz FK/JOIN para tabelas Tokens
- Human-first: CRUD 100% funcional sem OpenAI

</specifics>

<deferred>
## Deferred Ideas

- `catalog_service_embeddings` + `CREATE EXTENSION vector` → Phase 53
- Compose/sync-on-write → Phase 53
- Classify API → Phase 54
- Módulo Tokens real (ledger/capacity) → Phase 55 (research flag)
- Analytics → Phases 56–57

</deferred>
