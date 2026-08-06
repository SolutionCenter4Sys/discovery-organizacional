# Architecture Research — Orchestra v3.0

**Domain:** Catálogo de Serviços (AI-ready) + Módulo Tokens (feature flag) + Analytics
**Researched:** 2026-07-20
**Confidence:** HIGH (brownfield — camadas, convenções e AI-SPEC já mapeados no código/pesquisa)
**Mode:** Architecture integration (new vs modified, module boundary, data flow, build order)

> Substitui a versão anterior deste arquivo (foco v2.9 — metadados operacionais no grafo). Este documento cobre a integração de v3.0: catálogo de serviços + retrieval de IA + módulo Tokens + analytics no Orchestra existente.

---

## Executive Verdict

v3.0 adiciona uma **família de entidades nova** (`catalog_services` + N:N + embeddings) que reusa `catalog_areas`/`catalog_systems`/`catalog_responsibles`/`processes` já existentes, um **motor de retrieval híbrido** (pgvector + FTS PT-BR → gpt-4o classify) documentado no `AI-SPEC.md`, um **módulo Tokens** inteiramente novo e desacoplado por feature flag (schema próprio, sem FK reversa do catálogo), e uma **camada de analytics** que lê de dois conjuntos de fontes dependendo do flag. Nenhuma tabela existente é alterada além de uma coluna nullable (`custo_tokens`) em `catalog_services` — não há migração destrutiva. O núcleo (`/catalog` CRUD, fluxograma, scoring) continua funcionando com `OPENAI_API_KEY` ausente e com o módulo Tokens OFF (human-first preservado).

---

## Baseline Architecture (as-is)

```text
Organization (ORG_ID) → Campaign → Process → {responses, chat, scores, flowchart, documents}
                       └→ catalog_areas ──┬→ catalog_responsibles (area_id)
                          catalog_systems ┘   (sem FK a processes ainda; link textual legado)

UI (/catalog, 3 tabs) → supabase-queries.ts → /api/catalog/{areas,systems,responsibles}
                                             → catalog-queries.ts → pool (pg)
```

| Conceito | Estado atual | Gap v3.0 |
|----------|--------------|----------|
| `catalog_areas/systems/responsibles` | CRUD simples, sem AI, sem N:N com `processes` | Precisa ser a base do vínculo serviço↔sistema↔processo |
| `/catalog/page.tsx` | 3 tabs (Sistemas, Áreas, Responsáveis) | Nova tab "Serviços" |
| Agentes IA (`src/lib/agents/*`) | Pipeline 5 agentes de fluxograma; `getOpenAI()` singleton | Novo motor de classify não é agente de fluxograma — módulo próprio `src/lib/catalog/*` |
| Analytics/Dashboard | `src/app/dashboard/page.tsx` — métricas de discovery/score | Sem noção de catálogo, consumo ou capacidade |
| Feature flags | Nenhum flag de módulo existente (`ORG_ID`/`APP_ENV` são config de deploy, não flags de feature) | Primeiro flag de módulo comercial do produto |
| `pg` extensions | Nenhuma extensão além do core PostgreSQL | `vector`, `pg_trgm` |

**Invariantes a preservar**

- Single-tenant `ORG_ID`; sem row-level multi-tenancy nova
- Camadas: UI → `supabase-queries.ts` → `/api` → `*-queries.ts` → `pool` (nunca pular camada)
- Human-first: catálogo funciona com IA off; Tokens funciona com catálogo, mas catálogo **nunca** depende de Tokens
- `requireAuth` em toda rota nova (`src/lib/db/require-auth.ts`)

---

## System Overview

```text
┌───────────────────────────── UI (Next.js client) ─────────────────────────────┐
│  /catalog (+ tab Serviços)     /tokens/* (NEW, oculto se flag OFF)            │
│  /dashboard (+ paineis catálogo)              (+ painéis Tokens se flag ON)  │
└───────────────┬─────────────────────────────────┬─────────────────────────────┘
                │ supabase-queries.ts               │ supabase-queries.ts
                ▼                                   ▼
┌───────────────────────────── API Route Handlers ──────────────────────────────┐
│ /api/catalog/services      /api/catalog/classify     /api/catalog/analytics  │
│ /api/tokens/* (NEW, 404 se flag OFF)     /api/analytics/tokens (NEW, gated)  │
└───────┬───────────────────────┬─────────────────────────────┬─────────────────┘
        │                       │                               │
        ▼                       ▼                               ▼
┌──────────────────┐  ┌─────────────────────┐  ┌──────────────────────────────┐
│ catalog-services- │  │ classify-request.ts  │  │ analytics-service.ts (NEW)   │
│ queries.ts (NEW)  │  │ (hybrid retrieve      │  │  branch: isTokensEnabled()   │
│ + compose/embed    │  │  + gpt-4o structured) │  │  → catalog-analytics-queries │
│ hooks (NEW)        │  │                       │  │  → + tokens-analytics (ON)   │
└─────────┬──────────┘  └──────────┬────────────┘  └──────────────┬────────────────┘
          │                        │                               │
          ▼                        ▼                               ▼
┌────────────────────────────────────── PostgreSQL (pg pool) ───────────────────────┐
│ catalog_services · catalog_service_{systems,processes} · catalog_service_embeddings│
│ catalog_classify_events (NEW — funil/eval)                                         │
│ catalog_areas/systems/responsibles/processes (REUSADAS, FK only)                   │
│ tokens_capacity · tokens_ledger · tokens_balances (NEW, módulo flag; sem FK reversa)│
│ extensions: vector, pg_trgm                                                        │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

---

## Component Responsibilities

| Componente | Responsabilidade | Status |
|------------|-------------------|--------|
| `catalog_services` + N:N + embeddings | SoT do dicionário de serviços; canal dual form/chat | NEW (schema locked no AI-SPEC) |
| `catalog_classify_events` | Log de eventos de classify (funil, eval, freshness) | NEW |
| `src/lib/db/catalog-services-queries.ts` | CRUD AI-agnóstico; único ponto de escrita em `catalog_services` | NEW |
| `src/lib/db/catalog-retrieval-queries.ts` | SQL do hybrid shortlist (lexical + semantic) | NEW |
| `src/lib/catalog/compose-service-document.ts` | Função pura: row+joins → texto para embed/FTS | NEW |
| `src/lib/catalog/embed-service.ts` | Chama OpenAI embeddings; upsert/delete em `catalog_service_embeddings` | NEW |
| `src/lib/catalog/classify-request.ts` | Orquestra hybrid retrieve → gpt-4o structured classify | NEW |
| `src/app/api/catalog/services/**` | CRUD HTTP; `requireAuth` | NEW |
| `src/app/api/catalog/classify/route.ts` | Entry point do motor de IA (auth-guarded) | NEW |
| `src/lib/tokens/module-flag.ts` | `isTokensModuleEnabled()` — única fonte de verdade do flag no server | NEW |
| `src/lib/db/tokens-queries.ts` | CRUD capacidade/ledger/saldos — schema próprio, sem FK reversa do catálogo | NEW |
| `src/app/api/tokens/**` | CRUD HTTP; 404 se flag OFF antes de qualquer query | NEW |
| `src/lib/analytics/analytics-service.ts` | Facade única; decide fonte (catálogo-only vs +ledger) por flag | NEW |
| `src/lib/analytics/catalog-analytics-queries.ts` | Cobertura, funil de classify, heatmap área×sistema | NEW |
| `src/lib/analytics/tokens-analytics-queries.ts` | Saldos, consumo, showback a partir do ledger | NEW (só chamado se flag ON) |
| `src/lib/db/catalog-queries.ts` | CRUD áreas/sistemas/responsáveis (existente) | UNCHANGED — reusado via FK |
| `src/lib/org/context.ts` | `getOrganizationId()` (existente) | UNCHANGED — usado por todos os módulos novos |
| `src/lib/agents/openai-client.ts` | `getOpenAI()` / `AGENT_MODEL` singleton (existente) | UNCHANGED — reusado por embed/classify |

---

## Module Boundary — Feature Flag Tokens

Este é o ponto de maior risco de acoplamento indevido; a regra é **uma direção só**.

```text
                 pode importar / fazer FK →
Tokens module  ─────────────────────────────►  Catalog (catalog_services.id)
Catalog        ───────────────  X  NÃO  ──────►  Tokens (ledger/balances/capacity)

Analytics facade é o ÚNICO componente autorizado a ler dos dois lados.
```

**Mecanismo de flag (duas camadas, nunca confiar só no client):**

| Camada | Variável | Uso |
|--------|----------|-----|
| Server (enforcement real) | `TOKENS_MODULE_ENABLED=true\|false` (env, por deploy/cliente) | `isTokensModuleEnabled()` em `src/lib/tokens/module-flag.ts`; toda rota `/api/tokens/*` e `/api/analytics/tokens` chama isso **antes** de qualquer query e retorna `404` se OFF (não `403` — módulo não deve "existir" para o cliente) |
| Client (cosmético, nav/UI) | `NEXT_PUBLIC_TOKENS_MODULE_ENABLED` (build-time, mesmo valor do server) | Sidebar/nav esconde `/tokens/*`; `custo_tokens` some de formulários — mas API real segue sendo a fonte de verdade |

**Regras de acoplamento:**

1. `catalog_services.custo_tokens` é **nullable**, existe sempre no schema; APIs de catálogo (`GET /api/catalog/services`, `POST /api/catalog/classify`) omitem/zeram o campo na resposta quando `isTokensModuleEnabled() === false` — não removem a coluna.
2. Tabelas Tokens (`tokens_capacity`, `tokens_ledger`, `tokens_balances`) referenciam `catalog_services.id` via FK simples (read-only do ponto de vista do catálogo); **nenhuma query em `catalog-services-queries.ts` ou `classify-request.ts` faz JOIN com tabelas Tokens** — a mesma regra do AI-SPEC §4.8 se estende a analytics.
3. `analytics-service.ts` é o único módulo que importa tanto `catalog-analytics-queries.ts` quanto `tokens-analytics-queries.ts`; nenhum outro consumidor deve importar `tokens-analytics-queries.ts` diretamente sem passar pela facade.
4. Migração das tabelas Tokens (`db/migrations/021_tokens_module.sql`) **não é condicionada ao flag** — DDL existe sempre; o flag gate é applicativo (API + UI), nunca `IF NOT EXISTS` condicional a env var. Isso evita drift de schema entre clientes com o módulo ligado/desligado.

---

## Recommended Project Structure

```text
db/migrations/
├── 020_catalog_services.sql        # extensions vector+pg_trgm; catalog_services,
│                                    #   catalog_service_systems, catalog_service_processes,
│                                    #   catalog_service_embeddings, catalog_classify_events
└── 021_tokens_module.sql           # tokens_capacity, tokens_ledger, tokens_balances (schema
                                     #   sempre existe; gate é applicativo, não SQL)

src/lib/db/
├── catalog-queries.ts               # UNCHANGED (áreas/sistemas/responsáveis)
├── catalog-services-queries.ts      # NEW — CRUD serviços, AI-agnóstico
├── catalog-retrieval-queries.ts     # NEW — SQL hybrid shortlist (lexical+semantic)
└── tokens-queries.ts                # NEW — CRUD capacidade/ledger/saldos

src/lib/catalog/
├── compose-service-document.ts      # NEW — pure fn: row+joins → texto embed/FTS
├── embed-service.ts                 # NEW — OpenAI embed + upsert/delete
└── classify-request.ts              # NEW — hybrid retrieve + gpt-4o structured pick

src/lib/tokens/
└── module-flag.ts                   # NEW — isTokensModuleEnabled()

src/lib/analytics/
├── analytics-service.ts             # NEW — facade; branch por flag
├── catalog-analytics-queries.ts     # NEW — cobertura, funil, heatmap
└── tokens-analytics-queries.ts      # NEW — saldos, consumo, showback

src/app/api/catalog/
├── services/route.ts                # NEW — GET list / POST create
├── services/[id]/route.ts           # NEW — GET / PATCH / DELETE
├── classify/route.ts                # NEW — POST (motor de IA)
└── analytics/route.ts               # NEW — GET (dashboards catálogo)

src/app/api/tokens/
├── capacity/route.ts                # NEW — gated
├── ledger/route.ts                  # NEW — gated
└── balances/route.ts                # NEW — gated

src/app/api/analytics/tokens/route.ts # NEW — gated

src/app/catalog/page.tsx              # MODIFIED — + <TabsTrigger value="services">
src/app/tokens/page.tsx               # NEW — só linkado no nav se flag ON
src/app/dashboard/page.tsx            # MODIFIED — + painéis catálogo/analytics

src/components/catalog/
├── catalog-services-tab.tsx          # NEW
└── catalog-service-form.tsx          # NEW — custo_tokens condicional por flag

src/components/dashboard/
├── catalog-coverage-panel.tsx        # NEW
├── catalog-classify-funnel-panel.tsx # NEW
└── tokens-balance-panel.tsx          # NEW — renderizado só se flag ON no client

src/types/
├── catalog.ts                        # MODIFIED — + CatalogService, ClassifyCatalogInput/Output
├── tokens.ts                         # NEW
└── analytics.ts                      # NEW (ou extend se já houver tipos de dashboard)
```

### Structure Rationale

- **`src/lib/catalog/` separado de `src/lib/db/catalog-services-queries.ts`:** segue o padrão já usado no projeto (`flowchart-queries.ts` = SQL puro; `agents/*` = lógica de IA) — compose/embed/classify não são SQL, não vão para `db/`.
- **`src/lib/tokens/` isolado de `src/lib/db/tokens-queries.ts`:** o flag-check é lógica de aplicação, não de acesso a dados; mantém `module-flag.ts` importável de qualquer camada (UI server components inclusive) sem trazer `pg`.
- **`analytics-service.ts` como facade única:** evita que páginas de dashboard precisem saber se o flag está ON/OFF — elas chamam uma função e recebem um payload já formatado (campos Tokens `null`/ausentes quando OFF).

---

## Architectural Patterns

### Pattern 1: Sync-on-write embedding (dual-channel sem drift)

**What:** toda escrita bem-sucedida em `catalog_services` (INSERT/UPDATE com `ativo=true`) recompõe `search_text`/`content_hash` e chama `upsertServiceEmbedding` de forma síncrona na mesma request; soft-delete apaga a linha de embedding.
**When to use:** catálogo é de baixa frequência de escrita (dezenas–centenas de serviços por org) — latência OpenAI (~200-400ms) é aceitável dentro do `PATCH`.
**Trade-offs:** simples e sem fila, mas acopla latência do OpenAI à resposta do CRUD. Se ficar lento, evoluir para `embedding_status: pending|ready|error` na própria linha (já previsto no AI-SPEC) sem mudar o contrato de leitura.

```typescript
// src/lib/db/catalog-services-queries.ts (após UPDATE)
const doc = composeServiceDocument(serviceWithJoins);
await pool.query(`UPDATE catalog_services SET search_text=$2, content_hash=$3 WHERE id=$1`, [id, doc.text, doc.hash]);
if (service.ativo) await upsertServiceEmbedding({ organizationId, serviceId: id, text: doc.text, contentHash: doc.hash });
else await pool.query(`DELETE FROM catalog_service_embeddings WHERE service_id=$1`, [id]);
```

### Pattern 2: Hybrid shortlist → classify (nunca full-catalog no prompt)

**What:** `classify-request.ts` sempre passa por `catalog-retrieval-queries.ts` (lexical `tsvector` + semantic `pgvector`, fundidos por score) antes de chamar `gpt-4o`; o modelo escolhe entre candidatos, nunca inventa `service_id`.
**When to use:** todo endpoint de classify/chat, mesmo com catálogo pequeno — estabelece o padrão antes que o catálogo cresça.
**Trade-offs:** uma chamada de embedding extra por request de classify (custo pequeno) vs. risco de custo/qualidade ao empilhar catálogo inteiro no prompt.

### Pattern 3: Analytics facade com branch por flag (não union de schemas)

**What:** `analytics-service.ts` chama sempre `catalog-analytics-queries.ts`; só chama `tokens-analytics-queries.ts` se `isTokensModuleEnabled()`. O payload de saída tem os campos Tokens como `null`/ausentes quando OFF — dashboards renderizam condicionalmente sem saber por quê.
**When to use:** qualquer métrica que dependa do ledger.
**Trade-offs:** exige que o payload de analytics seja tipado com campos opcionais desde o início (`src/types/analytics.ts`), em vez de dois tipos de resposta distintos — menos ramificação no client.

```typescript
export async function getAnalyticsSnapshot(orgId: string): Promise<AnalyticsSnapshot> {
  const catalog = await getCatalogAnalytics(orgId);
  const tokens = isTokensModuleEnabled() ? await getTokensAnalytics(orgId) : null;
  return { catalog, tokens };
}
```

### Pattern 4: FK-only coupling entre módulos

**What:** Tokens referencia `catalog_services.id`; catálogo nunca referencia tabelas Tokens. A única exceção é a coluna `custo_tokens` (dado, não FK) já prevista no schema do catálogo.
**When to use:** qualquer nova tabela do módulo Tokens que precise "saber" de qual serviço ela trata.
**Trade-offs:** nenhum — é a regra que garante "liga/desliga por cliente sem quebrar o núcleo" citada no `PROJECT.md`.

---

## Data Flow

### 1. CRUD de serviço → embedding (form-first)

```text
Analista edita serviço (UI)
    ↓ PATCH /api/catalog/services/[id]
catalog-services-queries.ts: UPDATE catalog_services (+ N:N systems/processes)
    ↓ (mesma request)
compose-service-document.ts → search_text + content_hash
    ↓ se content_hash mudou e ativo=true
embed-service.ts → OpenAI embeddings → upsert catalog_service_embeddings
    ↓ se ativo=false (soft-delete)
DELETE catalog_service_embeddings WHERE service_id = $1
```

### 2. Classify (chatbot / agente de alto nível)

```text
POST /api/catalog/classify { utterance, area_id?, top_k? }
    ↓ requireAuth
classify-request.ts
    ├─→ catalog-retrieval-queries.ts (lexical + semantic, top-k fundido)
    ├─→ gpt-4o structured (Zod CatalogMatchSchema)
    └─→ INSERT catalog_classify_events (status, confidence, service_id, area_id)
    ↓
Response: { status, service (custo_tokens omitido se flag OFF), confidence, candidates }
```

### 3. Analytics — catálogo-only (Tokens OFF)

```text
GET /api/catalog/analytics
    ↓ analytics-service.getAnalyticsSnapshot(orgId)
    ├─→ catalog-analytics-queries: cobertura por área/sistema,
    │     funil (SELECT status, COUNT(*) FROM catalog_classify_events GROUP BY status),
    │     heatmap área×sistema (via N:N)
    └─→ isTokensModuleEnabled() === false → tokens: null
Dashboard renderiza: cobertura, funil, heatmap. Sem cards de saldo/consumo.
```

### 4. Analytics — com Tokens (flag ON)

```text
GET /api/analytics/tokens (gated 404 se flag OFF)
    ↓ tokens-analytics-queries: saldo atual (tokens_balances),
        consumo por período (SUM tokens_ledger.amount GROUP BY period),
        showback por área/responsável (JOIN ledger → catalog_services.area_id)
    ↓ mesclado no mesmo AnalyticsSnapshot pela facade
Dashboard renderiza cards adicionais: saldo, consumo, showback.
```

---

## New vs Modified Components

### New (criar)

| Artefato | Camada | Depende de |
|----------|--------|------------|
| `db/migrations/020_catalog_services.sql` | DB | `catalog_areas/systems`, `processes` (FK) |
| `db/migrations/021_tokens_module.sql` | DB | `020` (FK `service_id`) |
| `src/lib/db/catalog-services-queries.ts` | DB | `020` |
| `src/lib/db/catalog-retrieval-queries.ts` | DB | `020` (extensions) |
| `src/lib/catalog/compose-service-document.ts` | Domínio puro | tipos de `catalog-services-queries.ts` |
| `src/lib/catalog/embed-service.ts` | Domínio + OpenAI | `getOpenAI()` existente |
| `src/lib/catalog/classify-request.ts` | Domínio + OpenAI | retrieval + embed |
| `src/app/api/catalog/services/**` | API | `catalog-services-queries.ts`, `requireAuth` |
| `src/app/api/catalog/classify/route.ts` | API | `classify-request.ts` |
| `src/lib/tokens/module-flag.ts` | Domínio puro | `process.env` |
| `src/lib/db/tokens-queries.ts` | DB | `021` |
| `src/app/api/tokens/**` | API | `module-flag.ts`, `tokens-queries.ts` |
| `src/lib/analytics/analytics-service.ts` | Domínio | `catalog-analytics-queries.ts`, `tokens-analytics-queries.ts`, `module-flag.ts` |
| `src/lib/analytics/catalog-analytics-queries.ts` | DB | `020` + `catalog_classify_events` |
| `src/lib/analytics/tokens-analytics-queries.ts` | DB | `021` |
| `src/app/api/catalog/analytics/route.ts` | API | `analytics-service.ts` |
| `src/app/api/analytics/tokens/route.ts` | API | `module-flag.ts`, `analytics-service.ts` |
| `src/components/catalog/catalog-services-tab.tsx` | UI | API services |
| `src/components/dashboard/*-panel.tsx` (3) | UI | API analytics |
| `src/types/tokens.ts`, `src/types/analytics.ts` | Tipos | — |

### Modified (extender)

| Artefato | Mudança |
|----------|---------|
| `src/types/catalog.ts` | + `CatalogService`, `ClassifyCatalogInput/Output` |
| `src/app/catalog/page.tsx` | + `<TabsTrigger value="services">` e `<CatalogServicesTab />` |
| `src/app/dashboard/page.tsx` | + painéis de catálogo (sempre) e Tokens (condicional) |
| `src/components/layout/sidebar.tsx` (ou equivalente de nav) | + item `/tokens` renderizado só se `NEXT_PUBLIC_TOKENS_MODULE_ENABLED` |
| `src/lib/supabase-queries.ts` | + funções `fetch` para `/api/catalog/services`, `/classify`, `/api/tokens/*`, `/api/analytics/*` |
| `.env` / `.env.local` / docs de deploy | + `TOKENS_MODULE_ENABLED`, `NEXT_PUBLIC_TOKENS_MODULE_ENABLED` |
| `.cursor/docs/` (client APIs, screens) | Documentar novos exports/rotas por regra de manutenção do projeto |

### Unchanged (não tocar sem necessidade)

| Artefato | Motivo |
|----------|--------|
| `src/lib/db/catalog-queries.ts` | Áreas/sistemas/responsáveis já servem como FK; catálogo de serviços só lê |
| `src/lib/db/queries.ts`, `flowchart-queries.ts` | Sem relação com serviços/Tokens neste milestone |
| `src/lib/agents/*` (pipeline fluxograma) | Motor de classify é módulo próprio, não estende os 5 agentes de fluxograma |
| `scoring-engine.ts` | PA/FTE de entrevista continua independente de Tokens |
| `src/lib/org/context.ts` | Reusado como está |

---

## Integration Points

### External Services

| Serviço | Padrão de integração | Notas |
|---------|----------------------|-------|
| OpenAI `text-embedding-3-small` | `getOpenAI().embeddings.create()` síncrono no write path | Reusa singleton `openai-client.ts`; sem novo client |
| OpenAI `gpt-4o` (`AGENT_MODEL`) | `response_format: json_object` + Zod `safeParse`, igual `callJsonAgent` | Rejeitar `service_id` fora do shortlist (anti-hallucination) |
| PostgreSQL `pgvector` | `CREATE EXTENSION vector`; npm `pgvector/pg` para `toSql`/`registerTypes` | Sem serviço externo; roda no mesmo Postgres do `DATABASE_URL` |
| PostgreSQL `pg_trgm` | `CREATE EXTENSION pg_trgm` | Suporte a `frases_gatilho` com nomes próprios/siglas |

### Internal Boundaries

| Boundary | Comunicação | Considerações |
|----------|-------------|----------------|
| Catálogo ↔ `catalog_areas/systems/responsibles` | FK direta (`area_id`, N:N `system_id`) | Sem tabela paralela; catálogo é o único novo consumidor de escrita cruzada (N:N) |
| Catálogo ↔ Tokens | FK unidirecional (`tokens_*.service_id → catalog_services.id`) | Catálogo nunca importa `tokens-queries.ts` nem `tokens-analytics-queries.ts` |
| Catálogo ↔ Analytics | Leitura via `catalog-analytics-queries.ts` (inclui `catalog_classify_events`) | Analytics não escreve em `catalog_services`; só lê |
| Tokens ↔ Analytics | Leitura via `tokens-analytics-queries.ts`, só quando flag ON | Chamado exclusivamente pela facade `analytics-service.ts` |
| Classify API ↔ Chat/wizard existente | Endpoint HTTP independente (`/api/catalog/classify`); não reusa `chat/route.ts` | Evita misturar contrato do wizard de discovery com o motor de catálogo |
| UI nav ↔ flag | `NEXT_PUBLIC_TOKENS_MODULE_ENABLED` no build; API sempre revalida com `TOKENS_MODULE_ENABLED` server-side | Nunca confiar só no flag client para esconder dados sensíveis |

---

## Suggested Build Order (phases)

Numbering continuity: v2.9 vai até Phase 51 (último alocado) → **v3.0 inicia Phase 52**.

| Phase | Nome | Entrega | Depende de | Evita |
|-------|------|---------|------------|-------|
| **52** | Schema catálogo de serviços + CRUD | Migration `020` (extensions + tabelas + N:N); `catalog-services-queries.ts`; API CRUD; tab "Serviços" em `/catalog` (sem IA) | `catalog_areas/systems/processes` (existentes) | Acoplar UI a embeddings antes de existirem |
| **53** | Storage AI-ready — compose + embeddings | `compose-service-document.ts`; `embed-service.ts`; sync-on-write; testes de estabilidade de `content_hash` e remoção no soft-delete | 52 | Rodar embed em background sem status visível |
| **54** | Classify API + eventos | `catalog-retrieval-queries.ts` (hybrid); `classify-request.ts`; `catalog_classify_events`; `POST /api/catalog/classify`; testes Zod anti-hallucination | 53 | Empilhar catálogo inteiro no prompt |
| **55** | Módulo Tokens — schema + flag + CRUD | Migration `021`; `module-flag.ts`; `tokens-queries.ts`; API `/api/tokens/*` (404 se OFF); nav condicional; `custo_tokens` oculto/exibido por flag no form do serviço | 52 (FK `service_id`) — paralelizável com 53–54 | Tokens ler/gravar em `catalog_services` fora da FK |
| **56** | Analytics — catálogo-only | `catalog-analytics-queries.ts` (cobertura, funil de `catalog_classify_events`, heatmap área×sistema); `analytics-service.ts` (facade, ainda sem branch real); painéis no dashboard | 54 (eventos), 52 | Depender do ledger para métricas básicas de catálogo |
| **57** | Analytics — Tokens (flag ON) | `tokens-analytics-queries.ts` (saldo, consumo, showback); branch real na facade; painéis condicionais no dashboard | 55, 56 | Um segundo endpoint de analytics fora da facade |
| **58** | Polish + regressão + docs | Vitest E2E do fluxo completo (CRUD→embed→classify), `npm run test:regression` verde, docs `.cursor/docs/` (client APIs, rotas, screens) | 52–57 | Scope creep (governança do agente — fica para fase futura) |

**Rationale da ordem**

1. Schema + CRUD (52) primeiro porque tudo depende de `catalog_services` existir — inclusive a FK do Tokens.
2. Embeddings (53) antes de classify (54) porque classify consome o índice vetorial; sem isso não há shortlist semântico.
3. Tokens (55) só precisa da tabela de serviços (52), não do motor de IA — pode rodar em paralelo com 53–54 se houver capacidade de time; a ordem sequencial acima é a mais segura para um único fluxo de trabalho.
4. Analytics catálogo-only (56) antes de Analytics Tokens (57) porque a facade precisa existir e funcionar com o flag OFF antes de aprender a mesclar uma segunda fonte — isso também valida o cenário "cliente sem Tokens" antes de complicar com ledger.
5. Polish (58) por último para não travar entregas incrementais em regressão de ponta a ponta prematura.

**Research flags**

- Phase 54: aprofundar se o volume de serviços por área ultrapassar ~30 ativos (stuffing threshold citado no AI-SPEC) — validar `hnsw.ef_search` antes de produção.
- Phase 55: schema completo de `tokens_ledger`/`tokens_capacity`/demandas é **fora do escopo do AI-SPEC atual** (Non-goals) — exige discuss/plan próprio antes de codificar; este documento só fixa a fronteira (FK + flag), não o modelo de dados interno do módulo.
- Phase 57: confirmar com produto se "showback" é por área, por responsável, ou ambos antes de fechar a query de agregação.

---

## Anti-Patterns to Avoid

| Anti-pattern | Por que dói | Em vez disso |
|--------------|-------------|--------------|
| JOIN de `catalog-services-queries.ts` com tabelas Tokens | Acopla núcleo ao módulo comercial; quebra "liga/desliga sem quebrar o núcleo" | FK só na direção Tokens→Catálogo; leitura combinada só na facade de analytics |
| Checar flag só no client (`NEXT_PUBLIC_*`) | Vaza dados de Tokens via API mesmo com nav escondida | Sempre revalidar `TOKENS_MODULE_ENABLED` no server antes de qualquer query |
| Migration condicional a env var (`IF flag THEN CREATE TABLE`) | Drift de schema entre clientes; migração vira não-determinística | DDL sempre roda; gate é applicativo |
| Empilhar catálogo inteiro no prompt do classify | Custo/qualidade colapsam além de ~30 serviços ativos | Hybrid shortlist top-k sempre, mesmo com catálogo pequeno |
| Embeddings de serviços inativos permanecendo no índice | Poluem vizinhos ANN, degradam recall | Delete síncrono no soft-delete, nunca "marcar e ignorar" |
| Dois tipos de resposta de analytics (com/sem Tokens) | Client precisa de `if (hasTokens)` espalhado em vários componentes | Um `AnalyticsSnapshot` com campo `tokens: TokensAnalytics | null` |
| Motor de classify reusando `chat/route.ts` do wizard de discovery | Mistura contrato de entrevista com contrato de catálogo | Endpoint dedicado `/api/catalog/classify` |
| Bloquear CRUD/form de catálogo esperando resultado do embed | Quebra human-first se OpenAI cair | Embed síncrono é aceitável em latência, mas erro de embed **não** deve fazer o `PATCH` do serviço falhar (log + `embedding_status` se evoluir para fila) |

---

## Scalability Considerations

| Concern | Escala ORG (hoje, single-tenant) | Nota |
|---------|-----------------------------------|------|
| `catalog_services` | Dezenas–centenas ativos por org | `ORDER BY embedding <=>` exato é suficiente antes de HNSW |
| `catalog_classify_events` | Cresce com uso do chatbot | Sem TTL definido neste milestone; considerar partição/retention em fase futura de governança do agente |
| Embeddings síncronos no write path | Aceitável — CRUD de catálogo é de baixa frequência | Reavaliar fila (`embedding_status`) só se latência incomodar analistas |
| Tokens ledger (volume de transações) | Fora do escopo deste documento (schema interno não fechado) | Dimensionar no discuss/plan da Phase 55 |
| Analytics facade | Duas queries no máximo por request (catálogo + tokens opcional) | Sem cache Redis necessário neste milestone; cachear por `updated_at` máximo se necessário depois |

---

## Confidence Assessment

| Área | Nível | Notas |
|------|-------|-------|
| Schema catálogo de serviços + retrieval | HIGH | Já especificado e locked em `AI-SPEC.md` |
| Reuso de `catalog_areas/systems/responsibles` | HIGH | Código lido diretamente em `catalog-queries.ts` |
| Módulo Tokens — fronteira (flag + FK) | HIGH | Regra de acoplamento é direta e já decidida no `PROJECT.md` |
| Módulo Tokens — schema interno (ledger/capacidade/demandas) | LOW | Explicitamente fora do escopo do AI-SPEC (Non-goals); precisa de discuss/plan próprio |
| Analytics — métricas catálogo-only | MEDIUM | Funil depende de `catalog_classify_events`, uma tabela nova proposta aqui (não estava no AI-SPEC original) |
| Analytics — métricas Tokens (saldo/consumo/showback) | LOW | Depende do schema interno do ledger, ainda não fechado |
| Build order / dependências | HIGH | Segue a ordem já indicada pelo usuário e valida com grafo de FKs |

## Gaps / Follow-ups

- Schema interno de `tokens_capacity`/`tokens_ledger`/`tokens_balances` (colunas, granularidade de período, regras de showback) precisa de discuss/plan dedicado na Phase 55 — este documento fixa só a fronteira.
- `catalog_classify_events` é uma proposta nova deste documento (necessária para o funil de analytics pedido no milestone); validar com produto se granularidade (por request) é suficiente ou se precisa agregação por sessão de chat.
- Confirmar se `/tokens/*` é rota própria ou sub-seção de `/catalog` — este documento assume rota própria por ser módulo comercial distinto, mas pode mudar na fase de UI-SPEC.
- Retention/TTL de `catalog_classify_events` não definido — só relevante se volume de chatbot crescer antes da fase de governança do agente (placeholder futuro).

---

## Sources

- `.planning/PROJECT.md` — milestone v3.0 goals, decisões locked, constraints
- `.planning/research/v3.0-catalog-ai-storage/AI-SPEC.md` — schema de `catalog_services`, retrieval híbrido, module boundary §4.8
- `src/lib/db/catalog-queries.ts` — CRUD existente de áreas/sistemas/responsáveis
- `src/app/catalog/page.tsx` — estrutura de tabs existente
- `src/lib/org/context.ts` — padrão `getOrganizationId()` (referência para `isTokensModuleEnabled()`)
- `.planning/STATE.md`, `.planning/ROADMAP.md` — numeração de phases (v2.9 termina em 51)
- `.planning/research/ARCHITECTURE.md` (v2.9, substituído por este arquivo) — padrão de documento de integração brownfield já estabelecido no projeto

---
*Architecture research for: Orchestra v3.0 — Catálogo de Serviços, AI Retrieval, Módulo Tokens, Analytics*
*Researched: 2026-07-20*
