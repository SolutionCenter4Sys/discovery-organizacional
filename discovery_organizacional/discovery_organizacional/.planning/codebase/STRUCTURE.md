# Codebase Structure

**Analysis Date:** 2026-06-16

## Directory Layout

```
discovery_organizacional/
├── src/                          # Código TypeScript/React da aplicação
│   ├── app/                      # Next.js App Router (páginas + API)
│   │   ├── api/                  # Route Handlers (~65 endpoints)
│   │   ├── dashboard/            # KPIs e ranking
│   │   ├── campaigns/            # Gestão de áreas/campanhas
│   │   ├── catalog/              # Catálogo organizacional
│   │   ├── processes/            # Lista e detalhe de processos
│   │   ├── chat/                 # Wizard de entrevista
│   │   ├── d/[slug]/             # Link público de discovery
│   │   ├── login/                # Autenticação
│   │   └── ...                   # pipeline, compare, report, simulator, etc.
│   ├── components/               # Componentes React por feature
│   │   ├── layout/               # AppShell, Sidebar, badges
│   │   ├── processes/            # Tabelas, pipeline, flowchart (maior subárvore)
│   │   ├── catalog/              # Abas do catálogo
│   │   ├── dashboard/            # Cards e gráficos
│   │   ├── chat/                 # Container do wizard
│   │   ├── ui/                   # Primitivos shadcn/ui
│   │   └── ...
│   ├── hooks/                    # Hooks client (flowchart autosave, lanes, comments)
│   ├── lib/                      # Lógica compartilhada (server + client-safe)
│   │   ├── db/                   # Pool PG + query modules
│   │   ├── agents/               # Pipeline IA (flowchart, prefill)
│   │   ├── flowchart/            # Conversores Mermaid ↔ React Flow, layout
│   │   ├── miro/                 # OAuth e importação Miro
│   │   ├── catalog/              # Validadores e ícones do catálogo
│   │   ├── export-xlsx/          # Geração de relatório multi-aba
│   │   └── org/                  # Contexto single-tenant
│   ├── types/                    # Tipos de domínio (index.ts, flowchart.ts, catalog.ts)
│   └── proxy.ts                  # Gate de autenticação (substitui middleware)
├── db/migrations/                # SQL aplicado em produção (Docker startup)
├── supabase/migrations/          # SQL histórico (nome legado; aplicar manual em dev)
├── scripts/                      # migrate.mjs, seed-org, backfill catálogo
├── public/                       # Assets estáticos (brand, demos HTML)
├── .cursor/rules/                # Regras de domínio (flowchart-asis, database-stack)
├── .planning/                    # Artefatos GSD (phases, codebase maps)
├── Dockerfile                    # Multi-stage Node 20 standalone
├── next.config.ts                # output: standalone, serverExternalPackages
├── package.json
└── tsconfig.json                 # strict, alias @/* → ./src/*
```

## Directory Purposes

**`src/app/`:**
- Purpose: Rotas Next.js — cada pasta com `page.tsx` é uma URL; `api/` contém Route Handlers
- Contains: Server e client pages; handlers REST
- Key files: `layout.tsx` (root), `page.tsx` (redirect `/dashboard`), `processes/[id]/page.tsx` (hub do processo)

**`src/app/api/`:**
- Purpose: Backend HTTP fino — autenticação, CRUD, agentes, export
- Contains: `route.ts` por endpoint; subpastas espelham URL
- Key groups:
  - `auth/session/` — login/logout/sessão
  - `campaigns/`, `processes/` — domínio core
  - `processes/[id]/flowchart/` — 20+ endpoints do editor AS-IS
  - `catalog/` — áreas, sistemas, responsáveis
  - `miro/` — OAuth e boards
  - `chat/`, `chat-messages/`, `responses/`, `scores/` — discovery

**`src/components/`:**
- Purpose: UI reutilizável e features visuais
- Contains: `"use client"` na maioria; subpastas por domínio
- Key files: `layout/app-shell.tsx`, `processes/flowchart/index.tsx`, `processes/flowchart/editor/canvas.tsx`

**`src/lib/db/`:**
- Purpose: Único ponto de acesso SQL server-side
- Contains: `pool.ts`, `queries.ts`, `flowchart-queries.ts`, `catalog-queries.ts`, `users-queries.ts`, `auth.ts`, `require-auth.ts`
- Key rule: Nunca importar de componentes client

**`src/lib/agents/`:**
- Purpose: Chamadas OpenAI estruturadas (JSON agents + text)
- Contains: 5 agentes de flowchart + `automation-prefill.ts`, `openai-client.ts`, `ai-run.ts`

**`src/lib/flowchart/`:**
- Purpose: Domínio puro do grafo (sem React)
- Contains: `reactflow-to-mermaid.ts`, `mermaid-to-reactflow.ts`, `layout-dagre.ts`, `diff-flowchart.ts`, `node-palette.ts`

**`src/hooks/`:**
- Purpose: Estado e efeitos do editor de fluxograma
- Contains: `use-flow-autosave.ts`, `use-flow-draft.ts`, `use-flow-lanes.ts`, `use-node-comments.ts`, `use-bpm-lint-alerts.ts`

**`src/types/`:**
- Purpose: Contratos TypeScript compartilhados
- Contains: `index.ts` (Campaign, Process, scores), `flowchart.ts` (ReactFlowJson), `catalog.ts`
- Pattern: Barrel em `index.ts` reexporta `./flowchart`

**`db/migrations/`:**
- Purpose: Evolução de schema executada automaticamente no container
- Contains: `000_full_setup.sql` até `018_02_catalog_backfill_systems.sql`, incluindo `012_users_and_rbac.sql`

**`scripts/`:**
- Purpose: Operações de deploy e manutenção
- Contains: `migrate.mjs`, `seed-org-once.mjs`, `catalog-backfill.mjs`

## Key File Locations

**Entry Points:**
- `src/app/page.tsx`: Redirect raiz → `/dashboard`
- `src/app/layout.tsx`: Fontes, `AppShell`, `HomologacaoBadge`
- `src/proxy.ts`: Auth gate para todas as rotas (export `proxy` + `config.matcher`)
- `server.js` (gerado): Entry do Next standalone em produção

**Configuration:**
- `next.config.ts`: `output: "standalone"`, `serverExternalPackages: ["pdf-parse"]`
- `tsconfig.json`: `strict: true`, paths `@/*` → `./src/*`
- `eslint.config.mjs`: ESLint 9 flat config (Next core-web-vitals + typescript)
- `postcss.config.mjs`: Tailwind v4 via `@tailwindcss/postcss`
- `components.json`: Registro shadcn/ui
- `.env` / `.env.local`: Variáveis de runtime (não commitar segredos)

**Core Logic:**
- `src/lib/db/queries.ts`: CRUD campaigns/processes/responses/scores/chat
- `src/lib/db/flowchart-queries.ts`: Versionamento de fluxogramas
- `src/lib/scoring-engine.ts`: Cálculo de potencial de automação
- `src/lib/mermaid-bpm.ts`: Sintaxe BPM, linter, prompts para agentes
- `src/lib/supabase-queries.ts`: Cliente HTTP para toda a UI

**Auth:**
- `src/lib/db/auth.ts`: Cookie HMAC `sid`
- `src/lib/db/users-queries.ts`: Users, bcrypt, roles
- `src/lib/supabase-auth.ts`: Cliente browser de sessão
- `src/app/api/auth/session/route.ts`: POST login/signup, GET sessão

**Flowchart (referência completa em `.cursor/rules/flowchart-asis.mdc`):**
- `src/components/processes/flowchart/index.tsx`: Orquestrador
- `src/components/processes/flowchart/approved-view.tsx`: Shell do editor
- `src/components/processes/flowchart/editor/`: Canvas React Flow
- `src/app/api/processes/[id]/flowchart/`: Todos os endpoints AS-IS

**Testing:**
- `src/**/*.test.ts`: Vitest (co-localizado com módulos)
- `vitest` configurado via `package.json` script `test`
- Sem Playwright/E2E no repositório

## Naming Conventions

**Files:**
- Módulos TypeScript/React: **kebab-case** — `use-flow-autosave.ts`, `flow-lanes-queries.ts`, `start-node.tsx`
- Route Handlers: sempre `route.ts` dentro de pasta que espelha a URL
- Páginas: `page.tsx` por rota
- Tipos de domínio: `src/types/index.ts`, `src/types/flowchart.ts`, `src/types/catalog.ts`

**Directories:**
- API: espelha URL — `src/app/api/processes/[id]/flowchart/lanes/[laneId]/route.ts`
- Componentes de feature: plural do domínio — `processes/`, `catalog/`, `dashboard/`
- Node types do editor: um arquivo por tipo em `editor/node-types/`

**Functions:**
- Exportadas: **camelCase** — `getCampaigns`, `applyDagreLayout`, `lintBpmConventions`
- Hooks: prefixo **`use`** — `useFlowAutosave`, `useNodeComments`
- Constantes de lookup: **SCREAMING_SNAKE** ou **PascalCase** conforme uso

**Types:**
- Entidades: **`interface`** — `Campaign`, `Process`, `CatalogArea`
- Unions/utilitários: **`type`** — `ProcessStage`, `AutosaveStatus`, `FlowNodeType`
- Enums de domínio: union types de string literals, não `enum` TypeScript

**Components:**
- Nome **PascalCase** (`FlowchartEditor`); arquivo **kebab-case** (`approved-view.tsx`)

## Where to Add New Code

**New API endpoint:**
- Implementation: `src/app/api/<recurso>/route.ts` (ou subpasta com `[param]`)
- Queries: `src/lib/db/<domínio>-queries.ts` (ou estender `queries.ts` se core)
- Client wrapper: adicionar função em `src/lib/supabase-queries.ts`
- Auth: `requireAuth(req, { roles: [...] })` no handler; declarar `runtime = "nodejs"` se usa DB

**New page/feature UI:**
- Page: `src/app/<rota>/page.tsx`
- Components: `src/components/<feature>/`
- Data: chamar funções de `supabase-queries.ts`, nunca `pool` direto
- Layout: registrar breadcrumb em `app-shell.tsx` se necessário; link na `sidebar.tsx`

**New flowchart capability:**
- UI: `src/components/processes/flowchart/`
- Domain: `src/lib/flowchart/` ou `src/lib/mermaid-bpm.ts`
- Persistence: `src/lib/db/flowchart-queries.ts` exclusivamente
- API: `src/app/api/processes/[id]/flowchart/<ação>/route.ts`
- Atualizar: `.cursor/rules/flowchart-asis.mdc`

**New catalog entity:**
- Types: `src/types/catalog.ts`
- Queries: `src/lib/db/catalog-queries.ts`
- API: `src/app/api/catalog/<entidade>/route.ts`
- UI: `src/components/catalog/`
- Migration: `db/migrations/0XX_<nome>.sql`

**New AI agent:**
- Agent: `src/lib/agents/<nome>.ts` usando `callJsonAgent` de `openai-client.ts`
- Types: `src/lib/agents/types.ts`
- Endpoint dedicado em `src/app/api/`
- Rastreio: `newAiRun()` de `ai-run.ts` quando gera conteúdo persistido

**New React hook (flowchart ou feature):**
- Location: `src/hooks/use-<nome>.ts`
- Test: co-localizar `use-<nome>.test.ts`

**New DB migration:**
- Authoritative: `db/migrations/0XX_<descrição>.sql`
- Mirror (opcional dev): `supabase/migrations/` com mesmo conteúdo
- Nunca alterar migrations já aplicadas — sempre append

**Utilities:**
- CSS/classes: `src/lib/utils.ts` (`cn()`)
- Shared pure helpers: `src/lib/<domínio>/` sem importar React

## Special Directories

**`.next/`:**
- Purpose: Build output do Next.js
- Generated: Yes
- Committed: No

**`node_modules/`:**
- Purpose: Dependências npm
- Generated: Yes (via `npm ci`)
- Committed: No

**`.planning/`:**
- Purpose: Artefatos GSD (roadmap, phases, codebase intelligence)
- Generated: Parcialmente por workflows GSD
- Committed: Sim (planejamento do projeto)

**`.cursor/rules/`:**
- Purpose: Regras persistentes para agentes (flowchart, database)
- Generated: Manual
- Committed: Sim

**`public/demo-processo-conciliacao-fiscal.html`:**
- Purpose: Asset estático de demonstração
- Generated: No
- Committed: Sim

**`db/migrations/` vs `supabase/migrations/`:**
- Purpose: Mesmo schema; `db/` é o caminho usado pelo Docker (`scripts/migrate.mjs`)
- `supabase/` mantém nome histórico da migração off-Supabase
- Ao adicionar migration: preferir `db/migrations/`; sincronizar `supabase/` se o time usa psql manual

## Route Map (Pages)

| Path | File | Purpose |
|------|------|---------|
| `/` | `src/app/page.tsx` | Redirect → dashboard |
| `/dashboard` | `src/app/dashboard/page.tsx` | KPIs e ranking |
| `/campaigns` | `src/app/campaigns/page.tsx` | Gestão de áreas |
| `/areas/[id]` | `src/app/areas/[id]/page.tsx` | Detalhe de área |
| `/catalog` | `src/app/catalog/page.tsx` | Catálogo org |
| `/sistemas` | `src/app/sistemas/page.tsx` | Vista de sistemas |
| `/processes` | `src/app/processes/page.tsx` | Lista de processos |
| `/processes/new` | `src/app/processes/new/page.tsx` | Criar processo |
| `/processes/[id]` | `src/app/processes/[id]/page.tsx` | Hub: entrevista, fluxograma, ROI |
| `/pipeline` | `src/app/pipeline/page.tsx` | Kanban de estágios |
| `/compare` | `src/app/compare/page.tsx` | Comparar processos |
| `/report` | `src/app/report/page.tsx` | Relatório executivo |
| `/simulator` | `src/app/simulator/page.tsx` | Simulador ROI |
| `/import` | `src/app/import/page.tsx` | Importação em lote |
| `/discovery/new` | `src/app/discovery/new/page.tsx` | Nova campanha discovery |
| `/chat/[processId]` | `src/app/chat/[processId]/page.tsx` | Wizard entrevista |
| `/d/[slug]` | `src/app/d/[slug]/page.tsx` | Link público (sem auth) |
| `/login` | `src/app/login/page.tsx` | Login/signup |
| `/settings` | `src/app/settings/page.tsx` | Configurações/usuários |
| `/integrations/miro` | `src/app/integrations/miro/page.tsx` | Status integração Miro |

## Import Aliases

| Alias | Resolves to |
|-------|-------------|
| `@/components` | `src/components` |
| `@/components/ui` | `src/components/ui` |
| `@/lib` | `src/lib` |
| `@/hooks` | `src/hooks` |
| `@/types` | `src/types` |

Prefira `@/` em vez de caminhos relativos longos. Use `import type` para tipos.

---

*Structure analysis: 2026-06-16*
