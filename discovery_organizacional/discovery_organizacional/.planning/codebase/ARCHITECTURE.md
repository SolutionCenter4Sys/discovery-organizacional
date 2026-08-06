<!-- refreshed: 2026-06-16 -->
# Architecture

**Analysis Date:** 2026-06-16

## System Overview

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                         Browser (React 19 Client)                            │
│  src/app/**/page.tsx  +  src/components/**                                   │
│  Data via fetch → src/lib/supabase-queries.ts (credentials: include)         │
│  Auth via src/lib/supabase-auth.ts → /api/auth/session                       │
└───────────────────────────────┬─────────────────────────────────────────────┘
                                │ HTTP
                                ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    Edge Auth Gate — src/proxy.ts                             │
│  Páginas públicas: /login, /d/*  |  APIs públicas: auth, by-slug, POST proc  │
│  Demais rotas: cookie sid (HMAC) obrigatório → 401/redirect                  │
└───────────────────────────────┬─────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│              Next.js 16 App Router — Route Handlers (Node.js)                │
│  src/app/api/**/route.ts  (~65 endpoints)                                    │
│  runtime = "nodejs" em rotas com DB, crypto, PDF, OAuth                       │
└───────┬─────────────────────────────┬───────────────────────────┬───────────┘
        │                             │                           │
        ▼                             ▼                           ▼
┌───────────────┐           ┌─────────────────┐         ┌─────────────────────┐
│  DB Layer     │           │  Domain / AI    │         │  External APIs      │
│  src/lib/db/  │           │  src/lib/       │         │  OpenAI gpt-4o      │
│  pool.ts      │           │  agents/        │         │  Miro OAuth+REST    │
│  *-queries.ts │           │  flowchart/     │         │                     │
└───────┬───────┘           │  scoring-engine │         └─────────────────────┘
        │                   └─────────────────┘
        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│              PostgreSQL Self-Hosted (pg Pool, max 10 conexões)               │
│  Migrations: db/migrations/ (runtime Docker) + supabase/migrations/ (hist.)  │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| App Shell | Layout global, sidebar, breadcrumbs, gate de login no cliente | `src/components/layout/app-shell.tsx` |
| Auth Proxy | Gate server-side de sessão para páginas e APIs | `src/proxy.ts` |
| API client (browser) | `fetch` tipado para todas as rotas `/api/*`; mesmas assinaturas da era Supabase | `src/lib/supabase-queries.ts` |
| Auth client (browser) | Sessão via cookie; listeners de estado em memória | `src/lib/supabase-auth.ts` |
| Session (server) | Cookie HMAC `sid`, `getSession(req)`, `makeCookieHeader` | `src/lib/db/auth.ts` |
| RBAC guard | `requireAuth(req, { roles })`, `assertProcessAccess` | `src/lib/db/require-auth.ts`, `src/lib/db/process-access.ts` |
| Org context | Single-tenant: `getOrganizationId()` de `ORG_ID` | `src/lib/org/context.ts` |
| DB pool | Singleton `globalThis._pgPool`, `pool.query` | `src/lib/db/pool.ts` |
| Core queries | CRUD campaigns, processes, responses, scores, chat, stage | `src/lib/db/queries.ts` |
| Flowchart queries | Versionamento `process_flowcharts`, drafts, publish | `src/lib/db/flowchart-queries.ts` |
| Flow lanes/comments | Swim lanes e comentários por nó | `src/lib/db/flow-lanes-queries.ts`, `src/lib/db/flow-comments-queries.ts` |
| Catalog queries | Áreas, sistemas, responsáveis por organização | `src/lib/db/catalog-queries.ts` |
| Users/RBAC | Login bcrypt, roles admin/analista/respondente | `src/lib/db/users-queries.ts` |
| Full export | Agregação multi-processo para XLSX | `src/lib/db/full-export-queries.ts` |
| Scoring engine | Cálculo PA, FTE, ROI a partir de respostas | `src/lib/scoring-engine.ts` |
| AI agents (flowchart) | Pipeline 5 agentes JSON/text | `src/lib/agents/*.ts` |
| Flowchart UI | Máquina de estados AS-IS + editor React Flow | `src/components/processes/flowchart/index.tsx` |
| Mermaid ↔ React Flow | Conversão bidirecional e layout dagre | `src/lib/flowchart/*.ts` |
| Miro integration | OAuth, normalização de frames | `src/lib/miro/*.ts` |
| Export XLSX | Relatório executivo multi-abas | `src/lib/export-xlsx/` |

## Pattern Overview

**Overall:** Next.js App Router com separação em camadas finas — UI client → fetch wrapper → Route Handlers → query modules → PostgreSQL. Domínio puro (scoring, BPM, conversores, prompts) vive em `src/lib/` sem React.

**Key Characteristics:**
- Páginas e componentes de feature são predominantemente `"use client"`; carregam dados via `supabase-queries.ts` (nunca importam `pool` no cliente).
- Rotas API finas: parse body → `requireAuth` → chamam query/agent → `NextResponse.json`.
- Domínio central: **Organization** → **Campaign (área)** → **Process** → artefatos (responses, chat, scores, flowchart versionado, documents).
- Fluxograma AS-IS é subdomínio com máquina de estados própria, representação dual (`reactflow_json` canônico + `mermaid_definition` derivado).
- Single-tenant por deploy: `ORG_ID` em env, não row-level multi-tenancy em runtime.
- Nomes `supabase-*` são legado — não usam SDK Supabase.

## Layers

**Presentation (UI):**
- Purpose: Rotas, formulários, dashboards, editor visual, wizard de entrevista
- Location: `src/app/`, `src/components/`
- Contains: `page.tsx`, componentes por domínio (`processes/`, `dashboard/`, `chat/`, `catalog/`, `layout/`, `ui/`)
- Depends on: `@/lib/supabase-queries`, `@/types`, hooks em `src/hooks/`
- Used by: Usuário no browser

**API (Route Handlers):**
- Purpose: Autenticação, CRUD, orquestração de agentes, upload, export
- Location: `src/app/api/**/route.ts`
- Contains: Handlers GET/POST/PATCH/DELETE; maioria com `export const runtime = "nodejs"`
- Depends on: `@/lib/db/*`, `@/lib/agents/*`, OpenAI/Miro onde aplicável
- Used by: `supabase-queries.ts`, chamadas `fetch` diretas pontuais

**Domain (pure logic):**
- Purpose: Regras de negócio puras (scoring, BPM lint, prompts, conversores, export)
- Location: `src/lib/` (exceto `db/`)
- Contains: `scoring-engine.ts`, `mermaid-bpm.ts`, `completeness.ts`, `export-xlsx/`, `flowchart/`, `agents/`, `catalog/`, `auth/`
- Depends on: `@/types`, libs npm (`@xyflow/react`, `exceljs`, etc.)
- Used by: API routes e, em casos limitados, componentes client (ex.: `completeness`)

**Data Access:**
- Purpose: SQL parametrizado via `pg`
- Location: `src/lib/db/`
- Contains: `pool.ts`, `queries.ts`, `flowchart-queries.ts`, `catalog-queries.ts`, `full-export-queries.ts`, `auth.ts`, `users-queries.ts`
- Depends on: `DATABASE_URL`, `DATABASE_SSL`, `SESSION_SECRET`
- Used by: Route handlers apenas (nunca client bundle)

**Schema / Migrations:**
- Purpose: DDL e evolução do banco
- Location: `db/migrations/*.sql` (usado em Docker/produção), `supabase/migrations/*.sql` (nome histórico, dev manual)
- Contains: tabelas `organizations`, `campaigns`, `processes`, `responses`, `scores`, `process_flowcharts`, `flow_lanes`, `flow_node_comments`, `catalog_*`, tokens Miro, `users`
- Used by: `scripts/migrate.mjs` no startup do container

## Data Flow

### Primary Request Path (leitura de processo na UI)

1. Usuário navega para `/processes/[id]` (`src/app/processes/[id]/page.tsx`).
2. `useEffect` chama `getProcess(id)`, `getResponses(id)`, etc. de `src/lib/supabase-queries.ts`.
3. `api<T>()` faz `fetch('/api/processes/[id]', { credentials: 'include' })`.
4. `src/proxy.ts` valida cookie `sid` antes de chegar ao handler.
5. Handler chama `requireAuth(req)` e delega a `getProcess()` em `src/lib/db/queries.ts`.
6. `pool.query(...)` retorna linhas; handler serializa JSON; página atualiza estado React local.

### Fluxograma AS-IS (editor + IA opcional)

1. `ProcessFlowchart` (`src/components/processes/flowchart/index.tsx`) carrega via `getFlowchart(processId)`.
2. Se não há versão ativa, POST `/api/processes/[id]/flowchart/start-blank` cria versão `approved` vazia (0 chamadas LLM).
3. `ApprovedView` renderiza `FlowchartEditor`; edições disparam `useFlowAutosave` → PUT `/flowchart/reactflow` com `expected_generation` (optimistic concurrency).
4. Endpoint regenera `mermaid_definition` via `reactFlowToMermaid` e persiste ambos em `process_flowcharts`.
5. Pipeline IA (opt-in): validate-input (Agents 1+2) → review (Agent 3) → approve (Agent 5) ou chat (Agent 4); ver `.cursor/rules/flowchart-asis.mdc`.
6. Publish: POST `/flowchart/publish` com `version_change_note` cria nova versão e pode chamar `promoteProcessToMapped`.

### Entrevista / Discovery chat

1. Entrevistado acessa link público `/d/[slug]` (`src/app/d/[slug]/page.tsx`) — bypass de auth no proxy.
2. `createProcess` via POST `/api/processes` (rota pública) associa processo à campanha.
3. Redireciona para `/chat/[processId]` com wizard (`src/components/chat/chat-container.tsx`).
4. Mensagens: POST `/api/chat` (streaming OpenAI) + persistência via `/api/chat-messages`.
5. Respostas estruturadas: POST `/api/responses/upsert`; scores calculados client-side (`scoring-engine.ts`) e salvos via `/api/scores/upsert`.

### Autenticação

1. Login em `/login` → POST `/api/auth/session` com email/senha.
2. `users-queries.ts` verifica bcrypt; `auth.ts` emite cookie HMAC `sid`.
3. `src/proxy.ts` bloqueia rotas não públicas sem sessão válida.
4. `AppShell` duplica gate no cliente para UX (redirect com `?next=`).
5. Roles: `admin`, `analista` (acesso amplo), `respondente` (só processos onde `owner_user_id` coincide).

**State Management:**
- Estado de servidor: PostgreSQL (fonte de verdade).
- Estado de UI: `useState`/`useEffect`/`useCallback` por página; sem Redux/Zustand global.
- Fluxograma editor: estado local React Flow + autosave debounced para API; rascunho local via `useFlowDraft`.
- Auth: cookie HTTP-only + listeners em memória (`supabase-auth.ts`).

## Key Abstractions

**Campaign → Process hierarchy:**
- Purpose: Hierarquia de discovery organizacional
- Examples: `src/types/index.ts` (`Campaign`, `Process`, `ProcessScore`), `src/lib/db/queries.ts`
- Pattern: Tipos TypeScript espelham colunas SQL; API retorna JSON idêntico aos tipos

**ProcessFlowchart (versioned AS-IS):**
- Purpose: AS-IS com inputs consolidados, formulário de revisão, Mermaid e React Flow
- Examples: `src/types/index.ts` + `src/types/flowchart.ts`, `src/lib/db/flowchart-queries.ts`
- Pattern: Append version + marcar anterior `superseded`; `getCurrentFlowchart` retorna versão ativa; índice único parcial `uniq_process_flowcharts_active`

**ReactFlowJson (canonical edit state):**
- Purpose: Grafo editável no canvas (`@xyflow/react`)
- Examples: `src/types/flowchart.ts`, conversores em `src/lib/flowchart/`
- Pattern: `reactflow_json` é canônico na edição; `mermaid_definition` derivado para export e Agent 4

**Organization catalog:**
- Purpose: Entidades governadas (áreas, sistemas, responsáveis) escopadas por `organization_id`
- Examples: `src/types/catalog.ts`, `src/lib/db/catalog-queries.ts`, `src/app/catalog/page.tsx`
- Pattern: CRUD via `/api/catalog/*`; `getOrganizationId()` injeta tenant em queries

**AI run attribution:**
- Purpose: Rastreabilidade `ai_run_id` / `ai_model` em nós gerados
- Examples: `src/lib/agents/ai-run.ts`, campos `source` em `FlowNodeData`
- Pattern: `newAiRun()` no início de cada execução de agente

**supabase-queries contract:**
- Purpose: Estabilizar contrato da UI após migração off-Supabase
- Examples: `src/lib/supabase-queries.ts`, `src/lib/supabase-auth.ts`
- Pattern: Funções exportadas chamam `/api/...` com `credentials: "include"`; erros lançam `Error` com status

## Entry Points

**Web pages:**
- Location: `src/app/**/page.tsx` (20 rotas)
- Triggers: Navegação HTTP
- Responsibilities: Compor features; `/` redireciona para `/dashboard` (`src/app/page.tsx`)

**Public discovery:**
- Location: `src/app/d/[slug]/page.tsx`
- Triggers: Link público da campanha (`campaigns.slug`)
- Responsibilities: Onboarding de entrevistado → cria processo → redireciona para chat

**API routes:**
- Location: `src/app/api/**/route.ts` (~65 handlers)
- Triggers: `fetch` do browser ou integrações (Miro OAuth callback)
- Responsibilities: CRUD, AI, export, Miro OAuth, batch import

**Auth proxy:**
- Location: `src/proxy.ts`
- Triggers: Toda requisição exceto assets estáticos (matcher em `config`)
- Responsibilities: Redirect login, 401 em APIs protegidas

**Docker runtime:**
- Location: `Dockerfile`, `next.config.ts` (`output: "standalone"`)
- Triggers: Deploy container (Easypanel)
- Responsibilities: Build Next standalone, seed org, migrate DB, `node server.js` na porta 3000

## Architectural Constraints

- **Threading:** Node.js single-threaded por request; Pool PG `max: 10` (`src/lib/db/pool.ts`).
- **Global state:** `globalThis._pgPool` (singleton de conexões); `globalThis._openaiClient`; listeners de auth em `Set` (`supabase-auth.ts`); cache de `ORG_ID` (`src/lib/org/context.ts`).
- **Runtime:** Rotas com DB/AI/crypto usam `runtime = "nodejs"`; `pdf-parse` é `serverExternalPackages` em `next.config.ts`.
- **Client boundary:** `pool` e `process.env.DATABASE_URL` nunca no bundle client.
- **Auth:** Email + senha bcrypt; domínio de email validado em homologação (`password-policy.ts`).
- **Flowchart invariantes:** Uma versão ativa por processo; Mermaid sempre `flowchart LR`; acesso a `process_flowcharts` só via `flowchart-queries.ts`.
- **Human-first flowchart:** Editor nunca bloqueado por estados IA; bootstrap sem LLM.

## Anti-Patterns

### Acesso direto ao banco fora dos módulos de query

**What happens:** Route handler ou componente importa `pool` e escreve SQL inline.
**Why it's wrong:** Duplica lógica de versionamento, bypassa guards de org, dificulta evolução de schema.
**Do this instead:** Adicionar função em `src/lib/db/*-queries.ts` e chamar do handler.

### UI importando lógica server-only

**What happens:** Componente client importa `pool`, `getOpenAI`, ou módulos que leem `process.env` secrets.
**Why it's wrong:** Vaza credenciais no bundle ou quebra build; viola boundary client/server do Next.js.
**Do this instead:** Expor via Route Handler e consumir com `supabase-queries.ts`.

### Bypass da máquina de estados do fluxograma

**What happens:** Handler grava direto em `process_flowcharts` sem `appendFlowchartVersion` / `updateActiveFlowchart`.
**Why it's wrong:** Quebra invariante de versão única ativa e auditoria `superseded`.
**Do this instead:** Usar APIs de `src/lib/db/flowchart-queries.ts` conforme `.cursor/rules/flowchart-asis.mdc`.

### Nome `supabase-*` interpretado como SDK Supabase

**What happens:** Agente sugere `@supabase/supabase-js` ou Supabase Auth.
**Why it's wrong:** Projeto migrou para PostgreSQL self-hosted com `pg`.
**Do this instead:** `src/lib/supabase-queries.ts` (fetch) + `src/lib/db/pool.ts` (server).

## Error Handling

**Strategy:** try/catch nos handlers; erros tipados (`AuthError`) com status HTTP; funções get-by-id retornam `null` em vez de lançar.

**Patterns:**
- Validação de entrada: status 400 com mensagem em português.
- `requireAuth` → 401/403 via `AuthError`.
- OpenAI ausente: 500 explícito em rotas de agentes.
- Pool: listener `'error'` no pool evita crash do processo Node (`pool.ts`).
- Autosave flowchart: 409 `StaleGenerationError` → UI de conflito (`use-flow-autosave.ts`).

## Cross-Cutting Concerns

**Logging:** `console.error` com prefixo de subsistema (`[pg pool]`, `[use-flow-autosave]`); sem segredos em logs.

**Validation:** Body via `await req.json().catch(() => null)` + checagem explícita de campos; validadores de catálogo em `src/lib/catalog/catalog-validators.ts`.

**Authentication:** Cookie HMAC server-side (`auth.ts`) + proxy gate (`proxy.ts`) + RBAC por rota (`require-auth.ts`) + ownership por processo (`process-access.ts`).

---

*Architecture analysis: 2026-06-16*
