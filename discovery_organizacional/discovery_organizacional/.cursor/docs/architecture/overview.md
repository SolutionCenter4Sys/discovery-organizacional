# Arquitetura — Orchestra

**Última revisão:** 2026-06-22  
**Fontes:** `.planning/codebase/ARCHITECTURE.md`, `src/proxy.ts`, `src/components/layout/app-shell.tsx`, `src/lib/db/*`

## Visão geral

```text
Browser (React client)
  │ fetch + credentials: include
  ▼
src/lib/supabase-queries.ts  ← wrapper HTTP (nome legado, não usa Supabase SDK)
  │
  ▼
src/proxy.ts  ← gate de sessão (cookie sid HMAC)
  │
  ▼
src/app/api/**/route.ts  ← Route Handlers (runtime nodejs quando DB/AI/crypto)
  │
  ├── src/lib/db/*-queries.ts  → PostgreSQL (pg pool)
  ├── src/lib/agents/*         → OpenAI
  └── src/lib/miro/*           → Miro REST + OAuth
```

Domínio puro (sem React): `src/lib/flowchart/`, `src/lib/import/`, `src/lib/scoring-engine.ts`, `src/lib/mermaid-bpm.ts`.

---

## Camadas e responsabilidades

| Camada | Local | Regra |
|--------|-------|-------|
| UI | `src/app/**/page.tsx`, `src/components/**` | Nunca importa `pool`; dados via `supabase-queries.ts` |
| API | `src/app/api/**/route.ts` | `requireAuth` + delega queries/agents |
| Domínio | `src/lib/` (exceto `db/`) | Lógica pura, testável |
| Dados | `src/lib/db/*.ts` | Único ponto SQL server-side |
| Schema | `db/migrations/*.sql` | Aplicado via `npm run migrate` / Docker startup |

---

## Autenticação e autorização

### Cookie de sessão

- **Arquivo:** `src/lib/db/auth.ts`
- Cookie HTTP-only `sid` com HMAC (`SESSION_SECRET`, mín. 32 chars)
- `getSession(req)` no server; `getSession()` / `signOut()` no client via `/api/auth/session`

### Proxy (fonte de verdade — D-16)

**Arquivo:** `src/proxy.ts`

**Páginas públicas** (`PUBLIC_PAGE_PREFIXES`):
- `/login`
- `/d/*` (discovery público por slug)

**APIs públicas** (`PUBLIC_API_ROUTES`):
- `GET/POST/DELETE /api/auth/session`
- `GET /api/campaigns/by-slug/[slug]`
- `POST /api/processes` (criação pelo respondente)
- `GET /api/miro/auth/callback`

Demais rotas: sem sessão → **401** (API) ou **redirect** `/login?next=...` (páginas).

### AppShell (gate client-side UX)

**Arquivo:** `src/components/layout/app-shell.tsx`

- Mesmos prefixos públicos que o proxy (`/login`, `/d/`)
- Loading → redirect login se `authenticated === false`
- Breadcrumbs via `BREADCRUMB_MAP`
- Sidebar desktop + Sheet mobile

### RBAC

**Arquivo:** `src/lib/db/require-auth.ts`

Roles: `admin`, `analista`, `respondente`.

- `requireAuth(req, { roles: [...] })` — lança `AuthError` (401/403)
- `assertProcessAccess` — respondente só acessa processos com `owner_user_id` igual ao usuário

Handlers protegidos tipicamente exigem `admin` ou `analista`; rotas de respondente validam ownership.

---

## Single-tenant

**Arquivo:** `src/lib/org/context.ts`

- `ORG_ID` em env define a organização do deploy
- `getOrganizationId()` injetado em queries de catálogo
- Não há row-level multi-tenancy em runtime — um deploy = um tenant

---

## Fluxos de dados principais

### Leitura de processo

1. `/processes/[id]` → `getProcess`, `getResponses`, etc.
2. `fetch('/api/processes/[id]')` com cookie
3. Handler → `requireAuth` → `queries.ts`
4. JSON → estado React local na página

### Fluxograma AS-IS (human-first)

1. `ProcessFlowchart` carrega versão ativa via `getFlowchart`
2. Sem versão → `POST .../flowchart/start-blank` (0 LLM)
3. Edição → `useFlowAutosave` → `PUT .../flowchart/reactflow` + `expected_generation`
4. Mermaid derivado server-side de `reactflow_json`
5. IA opcional via painel "Assistente IA" — ver [../components/flowchart-ui.md](../components/flowchart-ui.md)

### Entrevista / discovery

1. Respondente: `/d/[slug]` → `createProcess` → `/chat/[processId]`
2. Mensagens: `POST /api/chat` (streaming) + `/api/chat-messages`
3. Respostas: `/api/responses/upsert`; scores client-side → `/api/scores/upsert`

### Import visual (PDF/PNG/SVG/Miro)

1. Upload ou Miro picker na aba Fluxograma
2. Extractors → `ImportGraph` → `graphToReactFlow` → persist
3. Ver [../lib/import/overview-and-engine.md](../lib/import/overview-and-engine.md)

---

## Estado na UI

- **Sem Redux/Zustand global** — `useState`/`useEffect` por página
- Fluxograma: estado React Flow local + autosave debounced + rascunho `localStorage` (`useFlowDraft`)
- Auth: listeners em memória (`supabase-auth.ts`)

---

## Invariantes críticos

| Domínio | Invariante |
|---------|------------|
| Flowchart | Uma versão **ativa** por processo; Mermaid sempre `flowchart LR`; SQL só via `flowchart-queries.ts` |
| Flowchart | `reactflow_json` canônico na edição; Mermaid **derivado**, nunca inverso no import |
| Import | `ImportGraph` → `graphToReactFlow` → `reactFlowToMermaid` (pipeline unidirecional) |
| DB | Pool com listener `'error'` obrigatório (`pool.ts`) |
| Client | `pool` e secrets nunca no bundle browser |

---

## Anti-patterns

1. **SQL inline fora de `lib/db/`** — duplica versionamento, bypassa org guards
2. **UI importando server-only** — vaza env ou quebra build
3. **Bypass máquina de estados flowchart** — grava direto em `process_flowcharts`
4. **Confundir `supabase-*` com SDK Supabase** — são wrappers fetch/cookie legados

---

## Entry points

| Tipo | Arquivo |
|------|---------|
| Redirect raiz | `src/app/page.tsx` → `/dashboard` |
| Layout global | `src/app/layout.tsx` + `AppShell` |
| Auth gate | `src/proxy.ts` |
| Client API | `src/lib/supabase-queries.ts` |
| Produção | `node server.js` (Next standalone, Docker) |

---

## Cross-links

- Telas: [../screens/](../screens/)
- APIs: [../api/](../api/)
- DB: [../lib/db/core-queries.md](../lib/db/core-queries.md)
- Regras Cursor: [../../rules/](../../rules/)
