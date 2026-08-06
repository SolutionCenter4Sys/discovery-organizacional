# Stack Research

**Domain:** Catálogo de serviços B2B + retrieval de IA híbrido + módulo Tokens (feature flag) + dashboards analíticos — Orchestra v3.0
**Researched:** 2026-07-20
**Confidence:** HIGH (build direto sobre AI-SPEC já travado + stack existente validada; única superfície nova é pequena)

> Este documento **substitui** o `STACK.md` de milestones anteriores (v2.9 e anteriores). Ele **não re-pesquisa** o que já está validado (Next.js 16, `pg` pool, OpenAI gpt-4o, React Flow, Vitest, recharts) e **respeita** as decisões já travadas em `.planning/research/v3.0-catalog-ai-storage/AI-SPEC.md` (pgvector + FTS híbrido, `text-embedding-3-small`, sem LangChain/LlamaIndex/Agents SDK).

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| PostgreSQL extension `vector` (pgvector) | server-side — compilada do HEAD do repo `pgvector/pgvector` pelo entrypoint do Postgres | Índice vetorial dos embeddings de serviço | **Já auto-instalada** no Postgres self-hosted do Easypanel (`postgres:17`, serviço `automacoes_inteligentes_postgres`): o `command` do entrypoint checa `vector.so` e compila do source se ausente. Zero trabalho de infra novo — só confirmar no log antes do 1º deploy da migration |
| PostgreSQL extension `pg_trgm` | contrib module, built-in em qualquer imagem `postgres` oficial | Similaridade textual (nomes, siglas, gatilhos) | Contrib padrão do Postgres, sem compilação extra; complementa `tsvector` PT-BR já recomendado no AI-SPEC |
| `pgvector` (npm) | **^0.3.0** (latest, confirmado via `npm view`) | Serialização `vector(1536)` para `pg` (`toSql`, `registerTypes`) | **Única dependência npm nova** desta pesquisa; ponte oficial `pgvector-node` para `node-postgres`, já referenciada no AI-SPEC |
| Feature flag do módulo Tokens | Sem pacote — espelho do padrão Miro (`src/lib/miro/feature.ts` + `feature-guard.ts`) | Liga/desliga Tokens por ambiente/deploy | Orchestra é single-tenant por ambiente (`ORG_ID` por deploy). Reutilizar o mesmo padrão de módulo: `isTokensFeatureEnabled()` lendo env `TOKENS_MODULE_ENABLED=true` + guard de API 403. Catálogo permanece always-on |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `zod` | ^4.4.3 (já presente, sem bump) | Validação de schema estruturado | Output do classificador (`CatalogMatchSchema`, AI-SPEC) e payloads das rotas `catalog/services`, `catalog/classify` |
| `recharts` | ^3.8.1 já presente (bump opcional para ^3.9.2) | `FunnelChart`/`Funnel` nativo, `BarChart`/`LineChart` para saldos e consumo | Cobre funis e séries dos dashboards sem lib nova. `FunnelChart`/`Funnel` é built-in na série 3.x |
| `openai` | ^6.34.0 atual (bump opcional para ^6.48.0) | `embeddings.create` (`text-embedding-3-small`) via `getOpenAI()` existente | Sem breaking change de contrato nos endpoints usados entre minors 6.x |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| Vitest (já existente) | Testes de `composeServiceDocument` (hash estável), soft-delete removendo embedding, rejeição de `service_id` alucinado, flag Tokens ON/OFF | Seguir padrão de mock do cliente `openai` e de `src/lib/miro/feature.test.ts` |
| `db/migrations/` | Nova migration após `019_*` para `catalog_services`, N:N, `catalog_service_embeddings` e `CREATE EXTENSION` | Canônico; `supabase/migrations/` é espelho legado |

## Installation

```bash
# Node — único pacote novo desta pesquisa
npm install pgvector

# Env (por deploy / Easypanel) — módulo Tokens OFF por default
# TOKENS_MODULE_ENABLED=true   # só quando o cliente contratou capacidade/ledger

# SQL — dentro da nova migration (db/migrations/0NN_catalog_services_ai.sql)
# CREATE EXTENSION IF NOT EXISTS vector;
# CREATE EXTENSION IF NOT EXISTS pg_trgm;
```

**Nota de ops (Easypanel):** o Postgres self-hosted (`automacoes_inteligentes_postgres`, imagem `postgres:17`) já roda um `command` de entrypoint que verifica `$(pg_config --pkglibdir)/vector.so` e, se ausente, clona e compila `pgvector/pgvector` do GitHub antes de iniciar o `postgres`. `CREATE EXTENSION vector` deve funcionar sem intervenção manual — confirmar nos logs do container antes de aplicar a migration em produção.

## Integração com o stack existente

| Ponto de integração | Como |
|---------------------|------|
| `src/lib/db/pool.ts` | Continuar usando o wrapper `pool.query`; registrar tipos pgvector uma vez no checkout do client (`pgvector.registerTypes`) quando necessário |
| `src/lib/agents/openai-client.ts` | Reusar `getOpenAI()` / `AGENT_MODEL` (`gpt-4o`) para classify; novo call site para `embeddings.create` com `text-embedding-3-small` |
| `src/lib/db/catalog-queries.ts` | Extender família de queries — novos módulos `catalog-services-queries.ts` + `catalog-retrieval-queries.ts` (ver AI-SPEC §3 folder structure) |
| `src/types/catalog.ts` | Acrescentar tipos `CatalogService` e DTOs de classify; não criar tabela paralela de áreas |
| Feature flag (padrão Miro) | `src/lib/tokens/feature.ts` + `feature-guard.ts`: `isTokensFeatureEnabled()` lê `process.env.TOKENS_MODULE_ENABLED === "true"`; rotas de ledger/capacidade retornam 403 com mensagem pt-BR quando OFF; UI esconde `custo_tokens` e nav Tokens |
| Dashboard | Reusar `recharts` já no dashboard existente; agregar métricas em SQL (`date_trunc`, `percentile_cont`, `stddev`) |

### Padrão de flag (espelho Miro)

```typescript
// src/lib/tokens/feature.ts — espelho de src/lib/miro/feature.ts
export const TOKENS_FEATURE_DISABLED_MESSAGE =
  "Módulo Tokens desabilitado neste ambiente.";

/** Liga via env por deploy (single-tenant). Default OFF. */
export function isTokensFeatureEnabled(): boolean {
  return process.env.TOKENS_MODULE_ENABLED === "true";
}
```

Miro hoje usa constante de código (`MIRO_FEATURE_TEMPORARILY_DISABLED`); Tokens usa **env** porque o toggle é comercial por cliente/deploy, sem rebuild. O shape da API (`isXFeatureEnabled` + `feature-guard` + mensagem pt-BR) permanece idêntico.

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| pgvector no mesmo Postgres | Pinecone / Qdrant / Weaviate / Milvus | Só se catálogo > ~50k serviços ativos/org ou throughput ANN dedicado |
| Env `TOKENS_MODULE_ENABLED` + helper estilo Miro | LaunchDarkly / Unleash / Flagsmith / PostHog | Só se migrar para multi-tenant real com toggle remoto sem redeploy |
| Env flag Tokens | Coluna `organizations.tokens_enabled` | Só se um dia houver vários orgs no mesmo runtime (hoje: 1 `ORG_ID` por deploy) |
| recharts (`FunnelChart` + heatmap CSS) | visx / nivo / Chart.js / ApexCharts | Só se um gráfico específico for inviável com recharts |
| `tsvector` + `pg_trgm` | Elasticsearch / Algolia / Meilisearch | Escala multi-org de milhões de linhas — prematuro |
| Agregações SQL nativas | `simple-statistics` / `d3-array` no Node | Só pós-processamento de série já materializada no cliente |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| LangChain / LlamaIndex / OpenAI Agents SDK | Decisão travada no AI-SPEC; over-abstraction para classify-over-shortlist | SDK OpenAI direto + `pool.query` |
| Vector DB externo (Pinecone/Qdrant/Weaviate/Milvus) | Segunda superfície de ops; Postgres já tem pgvector no host | `pgvector` na mesma instância |
| Feature-flag SaaS (LaunchDarkly/Unleash/Flagsmith/PostHog) | Overhead externo para um flag por deploy | `TOKENS_MODULE_ENABLED` + `src/lib/tokens/feature.ts` (padrão Miro) |
| Coluna DB para flag Tokens | Acopla toggle comercial a schema; redeploy de env já é o modelo Miro/single-tenant | Env por ambiente |
| Nova lib de gráficos | Duplica `recharts` (já tem `FunnelChart`) | `recharts` + heatmap grid/CSS em TS puro |
| Elasticsearch / Algolia / Meilisearch | Prematuro na escala org-scoped | `tsvector` PT-BR + `pg_trgm` |
| `moment.js` | Descontinuado | `Intl.DateTimeFormat`; `date-fns` só se bucketing ficar complexo |
| `simple-statistics` / `d3-array` como padrão de métricas | Puxa dataset inteiro para Node | `percentile_cont`, `stddev`, `corr` em SQL |

## Stack Patterns by Variant

**Se módulo Tokens OFF (default, catálogo always-on):**
- Schema ativo: `catalog_services` + N:N + `catalog_service_embeddings`
- API/UI ocultam `custo_tokens`; rotas de ledger/capacidade → 403 via `feature-guard`
- Dashboards: só agregados de catálogo (cobertura por área, form vs chatbot)
- Porque: catálogo não depende do ledger (AI-SPEC §4.8)

**Se módulo Tokens ON (`TOKENS_MODULE_ENABLED=true`):**
- Tabelas capacidade/ledger fora de `catalog_services`, FK `service_id` apenas
- Dashboards de saldos/showback fazem JOIN isolado; classify **nunca** JOIN ledger
- Porque: flag não pode acoplar retrieval de IA a dados comerciais

**Se catálogo > ~25 serviços ativos por área:**
- Sempre shortlist híbrido → gpt-4o; nunca stuffed full catalog (AI-SPEC §4.7)

**Se catálogo > ~50k ativos/org (fora do horizonte):**
- Tuning HNSW antes de vector DB externo (AI-SPEC pitfall #1)

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| `pg@^8.20.0` | `pgvector@^0.3.0` (npm) | `pgvector/pg` → `registerTypes` / `toSql` |
| `postgres:17` (Easypanel) | extensão `vector` | Entrypoint já compila se `vector.so` ausente |
| `recharts@^3.8.1` / `^3.9.2` | `react@19.2.4` | `FunnelChart` nativo na série 3.x |
| `openai@^6.34.0` / `^6.48.0` | `embeddings.create` + chat JSON | Sem breaking change entre minors 6.x |

## Sources

- `.planning/research/v3.0-catalog-ai-storage/AI-SPEC.md` — decisões travadas (pgvector, FTS híbrido, `text-embedding-3-small`, `gpt-4o`, sem LangChain)
- `src/lib/miro/feature.ts` + `feature-guard.ts` — padrão de feature flag de módulo a espelhar
- `npm view` (2026-07-20) — `pgvector@0.3.0`, `zod@4.4.3`, `openai@6.48.0`, `recharts@3.9.2`
- https://recharts.github.io/en-US/api/FunnelChart/ — `FunnelChart`/`Funnel` nativo
- https://www.npmjs.com/package/pgvector + `pgvector/pgvector-node` — `registerTypes` / `toSql`
- Easypanel MCP — Postgres do projeto já compila `pgvector` no entrypoint
- PostgreSQL — `percentile_cont` / `stddev` / `corr` nativos

---
*Stack research for: Orchestra v3.0 — Catálogo de Serviços, AI Retrieval e Analytics*
*Researched: 2026-07-20*
