# Phase 53: Storage AI-ready — Compose + Embeddings - Context

**Gathered:** 2026-07-20
**Status:** Ready for planning
**Mode:** Autonomous — auto-aceito (AIR-01 bem definido no AI-SPEC)

<domain>
## Phase Boundary

Sync-on-write: compose `search_text`/`content_hash`, upsert embeddings pgvector para serviços ativos; delete embeddings no soft-delete; CRUD continua com OpenAI ausente.

</domain>

<decisions>
## Implementation Decisions

### Schema
- Migration `021_catalog_service_embeddings.sql`: `CREATE EXTENSION vector`; tabela conforme AI-SPEC §4.2
- MVP: chunk_kind = `primary` apenas

### Compose / Embed
- `src/lib/catalog/compose-service-document.ts` — texto + sha256 hash
- `src/lib/catalog/embed-service.ts` — OpenAI `text-embedding-3-small` 1536d; falha isolada (log, não throw no CRUD)
- Hook `syncServiceSearchIndex` chamado após create/update/softDelete em `catalog-services-queries.ts`
- Skip re-embed se content_hash inalterado
- Soft-delete: DELETE embeddings imediatamente

### Claude's Discretion
- Formato exato do compose string (seguir AI-SPEC §4.3)
- pgvector npm opcional — usar string literal do vector se mais simples

</decisions>

<code_context>
## Existing Code Insights
- Phase 52: `catalog-services-queries.ts`, `search_text`/`content_hash` já na tabela
- `getOpenAI()` em `openai-client.ts`
- AI-SPEC §4.6 / §4.11 sync pattern

</code_context>

<specifics>
## Specific Ideas
Human-first: embed failure never fails PATCH/POST.

</specifics>

<deferred>
## Deferred Ideas
- Multi-chunk trigger → later
- Hybrid classify → Phase 54
- Nightly rebuild → out of scope

</deferred>
