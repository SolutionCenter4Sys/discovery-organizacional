<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

<!-- gsd-project-start source:PROJECT.md -->

## Project

**Orchestra — Discovery Organizacional**

**Orchestra** (Discovery Organizacional) é uma plataforma B2B enterprise de **governança e mapeamento de processos**. O fluxograma AS-IS editável é o artefato central — a automação e o score de potencial são recursos opcionais aplicados sobre um processo já mapeado.

A **Foursys** é o tenant atual (primeira organização). A equipe **ORG** (analistas de processo da Foursys) são os primeiros usuários operacionais. O produto será comercializado para outras grandes empresas via contratos B2B externos — **sem billing in-app**.

**Core Value:** **Analistas conseguem mapear, editar e governar processos de ponta a ponta sem depender da IA para cada alteração** — se não dá para mudar uma letra no fluxo, o produto não funciona de verdade.

### Constraints

- **Tech stack:** Next.js 16 App Router, PostgreSQL self-hosted (`pg` pool), OpenAI gpt-4o — sem Supabase SDK
- **Audiência V1:** equipe ORG da Foursys exclusivamente
- **Tenant atual:** Foursys (Organization #1)
- **Qualidade:** foco explícito em qualidade de código — não acumular dívida técnica durante entrega de features
- **Integrações externas:** SharePoint e Catálogo de Serviços adiados; Miro já integrado
- **Segurança:** auth real + API guards são pré-requisito antes de novos épicos de feature
- **Deploy:** compatível com modelo single-tenant (configuração por ambiente, não row-level multi-tenancy)

<!-- gsd-project-end -->

<!-- gsd-stack-start source:codebase/STACK.md -->

## Technology Stack

## Languages

- TypeScript 5 — Todo o código de aplicação em `src/` (pages, API routes, libs, componentes)
- SQL — Schema e migrations em `supabase/migrations/` (nome histórico; não usa CLI Supabase)
- CSS — Estilos globais e tokens de design em `src/app/globals.css` (Tailwind v4 + variáveis CSS)
- HTML — Assets estáticos de demo em `public/` (ex.: `public/demo-processo-conciliacao-fiscal.html`)

## Runtime

- Node.js 20 (`node:20-bookworm-slim` no `Dockerfile`)
- Next.js App Router com `export const runtime = "nodejs"` nas API routes que acessam banco, PDF ou OAuth
- npm (scripts em `package.json`)
- Lockfile: presente (`package-lock.json`)

## Frameworks

- Next.js 16.2.4 — App Router, Route Handlers em `src/app/api/`, output `standalone` em `next.config.ts`
- React 19.2.4 — UI client-side (`"use client"` nas páginas interativas)
- Not detected — Nenhum runner (Jest/Vitest/Playwright), config de teste ou arquivo `*.test.*` / `*.spec.*` no repositório
- TypeScript 5 — `tsconfig.json` com `strict: true`, path alias `@/*` → `./src/*`
- ESLint 9 — `eslint.config.mjs` com `eslint-config-next` (core-web-vitals + typescript)
- Tailwind CSS 4 — via `@tailwindcss/postcss` em `postcss.config.mjs`
- shadcn/ui 4 — Configurado em `components.json` (style `base-nova`, `@base-ui/react`, `lucide-react`)
- Docker multi-stage — `Dockerfile` (builder + runner) para deploy containerizado

## Key Dependencies

- `pg` ^8.20.0 — Driver PostgreSQL; pool singleton em `src/lib/db/pool.ts`
- `openai` ^6.34.0 — Chat de discovery, agentes de fluxograma, análise de documentos/vídeo; singleton em `src/lib/agents/openai-client.ts` (modelo `gpt-4o`)
- `next` 16.2.4 — Framework full-stack
- `react` / `react-dom` 19.2.4 — Renderização UI
- `@xyflow/react` ^12.10.2 — Editor visual de fluxogramas (`src/components/processes/flowchart/editor/`)
- `@dagrejs/dagre` ^1.1.8 — Layout automático de nós (`src/lib/flowchart/layout-dagre.ts`, `swimlane-layout.ts`)
- `mermaid` ^11.15.0 — Renderização de diagramas BPM (`src/components/processes/flowchart/mermaid-canvas.tsx`)
- `pdf-parse` 1.1.1 — Extração de texto PDF server-side; marcado como `serverExternalPackages` em `next.config.ts`
- `cheerio` ^1.2.0 — Parsing HTML na normalização de import Miro (`src/lib/miro/normalizer.ts`)
- `@mirohq/miro-api` ^2.2.4 — Declarado em `package.json`; integração Miro usa `fetch` direto em `src/lib/miro/client.ts`
- `exceljs` ^4.4.0 — Exportação XLSX multi-aba (`src/lib/export-xlsx/`)
- `jspdf` ^2.5.2 — Exportação PDF client-side de fluxogramas (`src/components/processes/flowchart/export-menu.tsx`)
- `recharts` ^3.8.1 — Gráficos no dashboard
- `markmap-lib` / `markmap-view` ^0.18.12 — Visualização mapa mental (`src/components/processes/flowchart/mindmap-view.tsx`)
- `@dnd-kit/core` + `@dnd-kit/sortable` — Drag-and-drop em listas/tabelas
- `react-markdown` ^9.1.0 — Renderização Markdown em comentários e chat
- `class-variance-authority`, `clsx`, `tailwind-merge` — Utilitários de classes CSS (`src/lib/utils.ts`)
- `@opengsd/get-shit-done-redux` ^1.1.0 — Dependência GSD no projeto

## Configuration

- Variáveis lidas via `process.env` em runtime Node.js
- Arquivo `.env` referenciado por `docker-compose.yml` (`env_file: .env`); `.env.local` documentado em `README.md` para dev
- Variáveis críticas:
- `next.config.ts` — `output: "standalone"`, `serverExternalPackages: ["pdf-parse"]`
- `tsconfig.json` — Target ES2017, moduleResolution bundler, alias `@/*`
- `postcss.config.mjs` — Plugin `@tailwindcss/postcss`
- `components.json` — Registro shadcn/ui (aliases, CSS vars, icon library)
- `eslint.config.mjs` — Lint Next.js + TypeScript

## Platform Requirements

- Node.js 20+
- PostgreSQL acessível via `DATABASE_URL`
- `npm install` + `npm run dev` (porta 3000)
- Migrations SQL aplicadas manualmente via `psql` (ver `README.md` e `supabase/migrations/`)
- Deploy via Docker (`Dockerfile` + `docker-compose.yml`)
- Hosting: Easypanel — rede externa `easypanel-automacoes_inteligentes`, serviço `frontend` na porta 3000
- Imagem Next.js standalone (`node server.js`), usuário não-root `nextjs`
- `NEXT_TELEMETRY_DISABLED=1` no build e runtime

<!-- gsd-stack-end -->

<!-- gsd-conventions-start source:CONVENTIONS.md -->

## Conventions

## Naming Patterns

- Use **kebab-case** para módulos TypeScript/React: `use-flow-autosave.ts`, `flow-lanes-queries.ts`, `start-node.tsx`, `reactflow-to-mermaid.ts`.
- Route Handlers do App Router: sempre `route.ts` dentro de pastas que espelham a URL (`src/app/api/processes/[id]/flowchart/lanes/route.ts`).
- Páginas: `page.tsx` por rota (`src/app/compare/page.tsx`, `src/app/processes/[id]/page.tsx`).
- Tipos de domínio separados por feature: `src/types/index.ts` (core) e `src/types/flowchart.ts` (fluxograma).
- Use **camelCase** para funções exportadas: `getCampaigns`, `callJsonAgent`, `applyDagreLayout`, `lintBpmConventions`.
- Prefixo **`use`** no nome da função para hooks: `useFlowAutosave`, `useNodeComments`, `useFlowLanes`.
- Helpers internos não exportados em **camelCase**: `slugify`, `attachScore`, `getPool`.
- **camelCase** para estado, refs e parâmetros: `processId`, `lastJsonRef`, `debounceMs`.
- Constantes de configuração/lookup em **PascalCase** ou **SCREAMING_SNAKE** conforme o uso:
- Enums de domínio como **union types** de string literals, não `enum` TypeScript:
- **`interface`** para entidades de domínio e payloads de API locais: `Campaign`, `Process`, `PostBody` em rotas.
- **`type`** para unions, aliases e utilitários: `AutosaveStatus`, `LaneType`, `ClassValue`.
- Importe tipos com `import type { ... } from "@/types"` (ou `@/types/flowchart`).
- Reexporte submódulos de tipos via barrel em `src/types/index.ts`: `export * from "./flowchart"`.
- Nome do componente em **PascalCase** (`Button`, `ComparePage`, `FlowchartEditor`).
- Arquivo do componente em kebab-case alinhado ao nome (`compare/page.tsx` exporta `ComparePage` como default).

## Code Style

- **Prettier:** não detectado (sem `.prettierrc`, `prettier.config.*` ou script `format` em `package.json`).
- Estilo emerge do código existente e do ESLint Next:
- Ferramenta: **ESLint 9** com config flat em `eslint.config.mjs`.
- Presets: `eslint-config-next/core-web-vitals` + `eslint-config-next/typescript`.
- Comando: `npm run lint` → executa `eslint` sem argumentos extras.
- Ignores globais: `.next/**`, `out/**`, `build/**`, `next-env.d.ts`.
- `strict: true` em `tsconfig.json`.
- Path alias obrigatório para imports internos: `@/*` → `./src/*`.
- `jsx: "react-jsx"`; `moduleResolution: "bundler"`.
- `allowJs: true`, `noEmit: true` (build pelo Next).

## Import Organization

- `@/components` → `src/components`
- `@/components/ui` → componentes shadcn
- `@/lib` → `src/lib`
- `@/hooks` → `src/hooks`
- `@/types` → `src/types`
- Prefira `@/` em vez de caminhos relativos longos (`../../../`).
- Use `import type` para tipos; evite import inline de tipos em meio a valores.
- Não use barrel files amplos além de `src/types/index.ts` e índices locais (`editor/node-types/index.ts`, `edge-types/index.ts`).

## Error Handling

- Envolva handlers em `try/catch`.
- Validação de body: `await req.json().catch(() => null)` e checagem explícita de campos (`body?.label?.trim()`).
- Respostas de erro padronizadas:
- Algumas rotas usam mensagem tipada: `error instanceof Error ? error.message : "Internal server error"` (`src/app/api/chat/route.ts`).
- Rotas que usam `pg` ou agentes: declare no topo do arquivo:
- Funções retornam `null` ou `[]` quando não há registro — não lançam para “not found” na maioria dos casos.
- Pool: `throw new Error("DATABASE_URL não configurada")` se env ausente (`src/lib/db/pool.ts`).
- Listener obrigatório no Pool: `globalThis._pgPool.on("error", ...)` para evitar crash do processo.
- Helper interno `api<T>()` lança `Error` com status e body quando `!res.ok`.
- Funções “get by id/slug” engolem erro e retornam `null` via `try/catch` vazio (`getCampaign`, `getCampaignBySlug`).
- `console.error("[contexto]", err)` em falhas de persistência (`use-flow-autosave.ts`).
- Estado de erro exposto ao usuário (`AutosaveStatus: "error"`, labels em pt-BR).
- `.catch(console.error)` ocasional em `useEffect` de fetch (`src/app/processes/new/page.tsx`) — evite em código novo; prefira tratamento com estado de erro.
- `getOpenAI()` lança se `OPENAI_API_KEY` ausente.
- `callJsonAgent` lança `Error` descritivo se JSON inválido — não retorna fallback silencioso.
- Falhas de linter BPM: `console.warn` + retry em geradores; não rebaixar decisão do approver por linter (`src/lib/agents/approver.ts`, `mermaid-generator.ts`).

## Logging

- `console.error` — falhas de API, pool PostgreSQL, autosave, export XLSX.
- `console.warn` — retries de agentes, diagnósticos de linter BPM.
- Prefixe logs de subsistema: `[pg pool]`, `[use-flow-autosave]`.
- Não logue segredos nem conteúdo de `.env`.

## Comments

- Bloco de cabeçalho em rotas API explicando método e path (`/** GET / POST ... */` em `lanes/route.ts`).
- Invariantes de negócio e máquina de estados — ver também `.cursor/rules/flowchart-asis.mdc` para fluxograma.
- Separadores de seção em arquivos longos de queries:
- `eslint-disable-next-line` apenas com justificativa pontual (ex.: `react-hooks/exhaustive-deps` quando `persist` é estável).
- Use em hooks públicos, singletons e funções de layout/conversão não óbvias (`useFlowAutosave`, `getOpenAI`, `applyDagreLayout`).
- Documente parâmetros de opções via `interface Options` / `interface Result` em hooks — padrão em `src/hooks/use-flow-autosave.ts`, `use-flow-lanes.ts`.
- Não exija JSDoc em CRUD simples de `queries.ts`.
- Comentários e mensagens de UI/API de negócio em **português**.
- Identificadores de código e alguns erros técnicos em **inglês** (`Internal server error`, nomes de env vars).

## Function Design

- Route handlers: uma responsabilidade por método HTTP; delegue para `src/lib/db/*-queries.ts` e `src/lib/agents/*`.
- Arquivos de domínio pesado (`src/lib/mermaid-bpm.ts`, `src/lib/db/queries.ts`) concentram lógica — ao estender, prefira extrair para novo módulo em `src/lib/flowchart/` ou `src/lib/db/` em vez de inflar ainda mais um único arquivo.
- Objetos de opções nomeados para hooks e agentes: `{ processId, json, debounceMs?, enabled? }`.
- SQL parametrizado sempre com `$1, $2` via `pool.query(text, values)` — nunca concatene input do usuário em SQL.
- DB: `Promise<T | null>`, `Promise<T[]>`, ou `Promise<boolean>` para deletes.
- API: `NextResponse.json(data)` ou status `201` em criação.
- Agentes JSON: tipo genérico `callJsonAgent<T>` com parse estrito.

## Module Design

- **Named exports** para bibliotecas, hooks, queries e componentes UI reutilizáveis.
- **Default export** apenas para páginas Next (`export default function ComparePage()`).
- Constantes de registry exportadas como `const` imutável: `NODE_TYPES`, `NODE_PALETTE`.
- Use com moderação: `src/types/index.ts` reexporta `./flowchart`.
- Índices locais para React Flow: `src/components/processes/flowchart/editor/node-types/index.ts`.
- Evite barrel global de `src/components` ou `src/lib`.
- `"use client"` em páginas e componentes com estado, efeitos, React Flow, dnd-kit.
- Server Components por padrão onde não há interatividade (não forçar `"use client"` em leaf estático).
- Dados: páginas client chamam `getX()` de `src/lib/supabase-queries.ts` (fetch para `/api/*`), não importam `pool` diretamente.
- Componha com primitivos em `src/components/ui/*` (`Button`, `Card`, `Dialog`).
- Variantes via `class-variance-authority` + `cn()` de `src/lib/utils.ts`.
- Ícones: `lucide-react`.
- Tema e tokens em `src/app/globals.css` (CSS variables, incluindo `--flow-node-*` para fluxograma).

| Camada | Local | Acesso |
|--------|-------|--------|
| UI | `src/components/`, `src/app/**/page.tsx` | `@/lib/supabase-queries`, hooks |
| API | `src/app/api/` | `@/lib/db/*`, `@/lib/agents/*` |
| DB | `src/lib/db/*.ts` | apenas `pool` de `pool.ts` |
| Domínio puro | `src/lib/flowchart/`, `src/lib/mermaid-bpm.ts`, `scoring-engine.ts` | sem React, sem `fetch` |
| Tipos | `src/types/` | importados por todas as camadas |

- Banco: PostgreSQL via `pg`, nunca SDK Supabase (`database-stack.mdc`).
- Fluxograma: queries só em `flowchart-queries.ts`; pipeline de 5 agentes documentado em `flowchart-asis.mdc`.
- Next.js 16: consulte `node_modules/next/dist/docs/` antes de APIs novas (`AGENTS.md`).

<!-- gsd-conventions-end -->

<!-- gsd-architecture-start source:ARCHITECTURE.md -->

## Architecture

## System Overview

```text

```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| App Shell | Layout global, sidebar, breadcrumbs, gate de login no cliente | `src/components/layout/app-shell.tsx` |
| API client (browser) | `fetch` tipado para todas as rotas `/api/*`; mesmas assinaturas da era Supabase | `src/lib/supabase-queries.ts` |
| Auth client (browser) | Sessão via cookie; listeners de estado | `src/lib/supabase-auth.ts` |
| Session (server) | Cookie HMAC `sid`, `getSession(req)` | `src/lib/db/auth.ts` |
| DB pool | Singleton `globalThis._pgPool`, `pool.query` | `src/lib/db/pool.ts` |
| Core queries | CRUD campaigns, processes, responses, scores, chat | `src/lib/db/queries.ts` |
| Flowchart queries | Versionamento `process_flowcharts`, lanes, comments | `src/lib/db/flowchart-queries.ts`, `flow-lanes-queries.ts`, `flow-comments-queries.ts` |
| Scoring engine | Cálculo PA, FTE, ROI a partir de respostas | `src/lib/scoring-engine.ts` |
| AI agents (flowchart) | Pipeline 5 agentes JSON/text | `src/lib/agents/*.ts` |
| Flowchart UI | Máquina de estados AS-IS + editor React Flow | `src/components/processes/flowchart/index.tsx` |
| Mermaid ↔ React Flow | Conversão bidirecional e layout dagre | `src/lib/flowchart/*.ts` |
| Miro integration | OAuth, normalização de frames | `src/lib/miro/*.ts` |
| Export XLSX | Relatório executivo multi-abas | `src/lib/export-xlsx/` |

## Pattern Overview

- Páginas e componentes de feature são predominantemente `"use client"`; carregam dados via `supabase-queries.ts` (nunca importam `pool` no cliente).
- Rotas API finas: parse body → chamam query/agent → `NextResponse.json`.
- Domínio central: **Campaign (área)** → **Process** → artefatos (responses, chat, scores, flowchart versionado).
- Fluxograma AS-IS é subdomínio com máquina de estados própria, dual representation (`reactflow_json` + `mermaid_definition` derivado).

## Layers

- Purpose: Rotas, formulários, dashboards, editor visual, wizard de entrevista
- Location: `src/app/`, `src/components/`
- Contains: `page.tsx`, componentes por domínio (`processes/`, `dashboard/`, `chat/`, `layout/`, `ui/`)
- Depends on: `@/lib/supabase-queries`, `@/types`, hooks em `src/hooks/`
- Used by: Usuário no browser
- Purpose: Autenticação, CRUD, orquestração de agentes, upload, export
- Location: `src/app/api/**/route.ts`
- Contains: Handlers GET/POST/PATCH/DELETE; muitos com `export const runtime = "nodejs"`
- Depends on: `@/lib/db/*`, `@/lib/agents/*`, OpenAI/Miro onde aplicável
- Used by: `supabase-queries.ts`, chamadas `fetch` diretas pontuais
- Purpose: Regras de negócio puras (scoring, BPM lint, prompts, conversores, export)
- Location: `src/lib/` (exceto `db/`)
- Contains: `scoring-engine.ts`, `mermaid-bpm.ts`, `completeness.ts`, `export-xlsx/`, `flowchart/`, `agents/`
- Depends on: `@/types`, libs npm (`@xyflow/react`, `exceljs`, etc.)
- Used by: API routes e, em casos limitados, componentes client (ex.: `completeness`)
- Purpose: SQL parametrizado via `pg`
- Location: `src/lib/db/`
- Contains: `pool.ts`, `queries.ts`, `flowchart-queries.ts`, `full-export-queries.ts`, `auth.ts`
- Depends on: `DATABASE_URL`, `DATABASE_SSL`
- Used by: Route handlers apenas (nunca client bundle)
- Purpose: DDL e evolução do banco
- Location: `supabase/migrations/*.sql` (nome histórico; executar com `psql`/cliente PG)
- Contains: tabelas `campaigns`, `processes`, `responses`, `scores`, `process_flowcharts`, `flow_lanes`, `flow_node_comments`, tokens Miro, etc.

## Data Flow

### Primary Request Path (leitura de processo na UI)

### Fluxograma AS-IS (pipeline IA + editor)

### Entrevista / Discovery chat

### Autenticação

- Estado de servidor: PostgreSQL (fonte de verdade).
- Estado de UI: `useState`/`useEffect`/`useCallback` por página; sem Redux/Zustand global.
- Fluxograma editor: estado local React Flow + autosave debounced para API.
- Auth: cookie HTTP-only + listeners em memória (`supabase-auth.ts`).

## Key Abstractions

- Purpose: Hierarquia de discovery organizacional
- Examples: `src/types/index.ts` (`Campaign`, `Process`, `ProcessScore`), `src/lib/db/queries.ts`
- Pattern: Tipos TypeScript espelham colunas SQL; API retorna JSON idêntico aos tipos
- Purpose: AS-IS com inputs consolidados, formulário de revisão, Mermaid e React Flow
- Examples: `src/types/index.ts` + `src/types/flowchart.ts`, `src/lib/db/flowchart-queries.ts`
- Pattern: Append version + marcar anterior `superseded`; `getCurrentFlowchart` retorna versão ativa
- Purpose: Grafo editável no canvas (`@xyflow/react`)
- Examples: `src/types/flowchart.ts`, conversores em `src/lib/flowchart/`
- Pattern: `reactflow_json` é canônico na edição; `mermaid_definition` derivado para export e Agent 4
- Purpose: Rastreabilidade `ai_run_id` / `ai_model` em nós gerados
- Examples: `src/lib/agents/ai-run.ts`, campos `source` em `FlowNodeData`
- Pattern: `newAiRun()` no início de cada execução de agente
- Purpose: Estabilizar contrato da UI após migração off-Supabase
- Examples: `src/lib/supabase-queries.ts`, `src/lib/supabase-auth.ts`
- Pattern: Funções exportadas chamam `/api/...` com `credentials: "include"`

## Entry Points

- Location: `src/app/**/page.tsx`
- Triggers: Navegação HTTP
- Responsibilities: Compor features; `/` redireciona para `/dashboard` (`src/app/page.tsx`)
- Location: `src/app/d/[slug]/page.tsx`
- Triggers: Link público da campanha (`campaigns.slug`)
- Responsibilities: Onboarding de entrevistado → cria processo → redireciona para chat
- Location: `src/app/api/**/route.ts` (~50 handlers)
- Triggers: `fetch` do browser ou integrações
- Responsibilities: CRUD, AI, export, Miro OAuth
- Location: `Dockerfile`, `next.config.ts` (`output: "standalone"`)
- Triggers: Deploy container (ex.: Easypanel)
- Responsibilities: Build Next standalone, Node 20, porta 3000

## Architectural Constraints

- **Threading:** Node.js single-threaded por request; Pool PG `max: 10` (`src/lib/db/pool.ts`).
- **Global state:** `globalThis._pgPool` (singleton de conexões); listeners de auth em `Set` (`supabase-auth.ts`).
- **Runtime:** Rotas com DB/AI/crypto usam `runtime = "nodejs"`; `pdf-parse` é `serverExternalPackages` em `next.config.ts`.
- **Client boundary:** `pool` e `process.env.DATABASE_URL` nunca no bundle client.
- **Auth:** Email-only login (sem verificação de senha real em `auth/session/route.ts`); adequado a ambiente interno/homologação.
- **Flowchart invariantes:** Uma versão ativa; Mermaid sempre `flowchart LR`; acesso a `process_flowcharts` só via `flowchart-queries.ts` (documentado em `.cursor/rules/flowchart-asis.mdc`).

## Anti-Patterns

### Acesso direto ao banco fora dos módulos de query

### UI importando lógica server-only

### Bypass da máquina de estados do fluxograma

### Nome `supabase-*` interpretado como SDK Supabase

## Error Handling

- Validação de entrada: status 400 com mensagem em português (ex.: `auth/session/route.ts`).
- OpenAI ausente: 500 explícito em `chat/route.ts` e rotas de agentes.
- Pool: listener `'error'` no pool evita crash do processo Node (`pool.ts`).

## Cross-Cutting Concerns

<!-- gsd-architecture-end -->

<!-- gsd-skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.cursor/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- gsd-skills-end -->

<!-- gsd-workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:

- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- gsd-workflow-end -->

<!-- gsd-profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- gsd-profile-end -->

<!-- GSD:project-start source:PROJECT.md -->

## Project

**Orchestra — Refactor do Motor de Importação de Fluxos**

Milestone brownfield do **Orchestra (Discovery Organizacional)** focado em refatorar o motor de IA que importa fluxogramas a partir de arquivos visuais (PDF, PNG/JPG, SVG). O produto continua sendo uma plataforma B2B de governança e mapeamento de processos para analistas da Foursys; este ciclo corrige a perda de fidelidade entre o diagrama fonte e o canvas React Flow gerado.

**Core Value:** **Analistas conseguem importar um fluxograma existente e obter no canvas a mesma sequência, os mesmos nós e os tipos corretos de card (ação vs. condição) — sem depender de reconstrução semântica que inventa ou distorce o fluxo original.**

### Constraints

- **Tech stack**: Manter Next.js App Router, `pg` pool, OpenAI gpt-4o — sem Supabase SDK
- **Editor human-first**: Import refatorado não pode bloquear edição manual nem exigir IA para publicar
- **Convenções BPM**: Mermaid sempre `flowchart LR`; tipos alinhados a `mermaid-bpm.ts` e `node-palette.ts`
- **Qualidade**: Refactor focado — não acumular dívida; preferir motor testável com fixture do PDF de referência
- **Single-tenant**: `ORG_ID` por ambiente; sem multi-tenancy neste milestone

<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->

## Technology Stack

## Languages

- TypeScript 5 — Todo o código de aplicação em `src/` (pages, API routes, libs, componentes)
- SQL — Schema e migrations em `db/migrations/` (canônico) e `supabase/migrations/` (legado espelhado)
- CSS — Estilos globais e tokens de design em `src/app/globals.css` (Tailwind v4 + variáveis CSS)
- JavaScript (ESM) — Scripts operacionais em `scripts/` (`migrate.mjs`, `seed-org-once.mjs`, helpers)
- HTML — Assets estáticos de demo em `public/` (ex.: `public/demo-processo-conciliacao-fiscal.html`)

## Runtime

- Node.js 20 (`node:20-bookworm-slim` no `Dockerfile`)
- Next.js App Router com `export const runtime = "nodejs"` nas API routes que acessam banco, PDF, OAuth ou crypto
- npm (scripts em `package.json`)
- Lockfile: presente (`package-lock.json`)

## Frameworks

- Next.js 16.2.4 — App Router, Route Handlers em `src/app/api/`, output `standalone` em `next.config.ts`
- React 19.2.4 — UI client-side (`"use client"` nas páginas interativas)
- Vitest 3.2.4 — Runner unitário; config em `vitest.config.ts` (`environment: "node"`, alias `@/*`)
- Comando: `npm test` → `vitest run`
- 32 arquivos `*.test.ts` em `src/` e `scripts/` (sem Playwright/Jest)
- ESLint 9 — `eslint.config.mjs` com `eslint-config-next` (core-web-vitals + typescript)
- Tailwind CSS 4 — via `@tailwindcss/postcss` em `postcss.config.mjs`
- shadcn/ui 4 — Configurado em `components.json` (style `base-nova`, `@base-ui/react`, `lucide-react`)
- Docker multi-stage — `Dockerfile` (builder + runner) para deploy containerizado

## Key Dependencies

- `pg` ^8.20.0 — Driver PostgreSQL; pool singleton em `src/lib/db/pool.ts` (`max: 10`, listener `'error'` obrigatório)
- `openai` ^6.34.0 — Chat de discovery, agentes de fluxograma, análise de documentos/vídeo; singleton em `src/lib/agents/openai-client.ts` (modelo `gpt-4o`)
- `next` 16.2.4 — Framework full-stack
- `react` / `react-dom` 19.2.4 — Renderização UI
- `bcrypt` ^6.0.0 — Hash de senhas em `src/lib/db/users-queries.ts`
- `@xyflow/react` ^12.10.2 — Editor visual de fluxogramas (`src/components/processes/flowchart/editor/`)
- `@dagrejs/dagre` ^1.1.8 — Layout automático de nós (`src/lib/flowchart/layout-dagre.ts`, `swimlane-layout.ts`)
- `mermaid` ^11.15.0 — Renderização de diagramas BPM (`src/components/processes/flowchart/mermaid-canvas.tsx`)
- `markmap-lib` / `markmap-view` ^0.18.12 — Visualização mapa mental (`src/components/processes/flowchart/mindmap-view.tsx`)
- `pdf-parse` 1.1.1 — Extração de texto PDF server-side; marcado como `serverExternalPackages` em `next.config.ts`
- `cheerio` ^1.2.0 — Parsing HTML na normalização de import Miro (`src/lib/miro/normalizer.ts`)
- `exceljs` ^4.4.0 — Exportação XLSX multi-aba (`src/lib/export-xlsx/`)
- `jspdf` ^2.5.2 — Exportação PDF client-side de fluxogramas (`src/components/processes/flowchart/export-menu.tsx`)
- `@mirohq/miro-api` ^2.2.4 — Declarado em `package.json`; integração Miro usa `fetch` direto em `src/lib/miro/client.ts` (SDK não importado em runtime)
- `@dnd-kit/core` + `@dnd-kit/sortable` — Drag-and-drop em listas/tabelas
- `recharts` ^3.8.1 — Gráficos no dashboard
- `react-markdown` ^9.1.0 — Renderização Markdown em comentários e chat
- `sonner` ^2.0.7 — Toasts
- `class-variance-authority`, `clsx`, `tailwind-merge` — Utilitários de classes CSS (`src/lib/utils.ts`)
- `@opengsd/get-shit-done-redux` ^1.1.0 — Dependência GSD no projeto

## Configuration

- Variáveis lidas via `process.env` em runtime Node.js
- Arquivo `.env` presente na raiz (Docker Compose via `env_file: .env` em `docker-compose.yml`)
- `.env.local` documentado em `README.md` para desenvolvimento local
- Scripts de migrate carregam `.env` / `.env.local` via `scripts/load-env.mjs` (shell env tem precedência)

| Variável | Propósito |
|----------|-----------|
| `DATABASE_URL` | Conexão PostgreSQL (pool + migrate) |
| `DATABASE_SSL` | `true` em produção; `false` local sem TLS |
| `SESSION_SECRET` | HMAC do cookie `sid` (mín. 32 caracteres) |
| `OPENAI_API_KEY` | Chat e agentes IA |
| `APP_ENV` | `HML` ou `PRD` — faixa de homologação e cookie `Secure` |
| `ALLOWED_EMAIL_DOMAINS` | Domínios permitidos no signup |
| `ORG_ID` | UUID da organização single-tenant (Phase 4 catálogo) |
| `MIRO_CLIENT_ID`, `MIRO_CLIENT_SECRET`, `MIRO_REDIRECT_URI` | OAuth Miro (opcional) |

- `next.config.ts` — `output: "standalone"`, `serverExternalPackages: ["pdf-parse"]`
- `tsconfig.json` — Target ES2017, `strict: true`, `moduleResolution: "bundler"`, alias `@/*` → `./src/*`
- `postcss.config.mjs` — Plugin `@tailwindcss/postcss`
- `components.json` — Registro shadcn/ui (aliases, CSS vars, icon library)
- `eslint.config.mjs` — Lint Next.js + TypeScript
- Build Docker usa Webpack explicitamente: `npm run build` → `next build --webpack` (Turbopack evitado por bindings nativos SWC em container)
- Canônico: `db/migrations/` (000–018+), aplicado via `npm run migrate`
- Legado espelhado: `supabase/migrations/` (nome histórico; não usa CLI Supabase)
- Brownfield: `npm run migrate:baseline` marca 000–011 sem executar SQL
- Docker startup: `node scripts/seed-org-once.mjs && node scripts/migrate.mjs && node server.js`

## Platform Requirements

- Node.js 20+
- PostgreSQL acessível via `DATABASE_URL`
- `npm install` + `npm run dev` (porta 3000)
- Migrations aplicadas via `npm run migrate` ou manualmente via `psql`
- Deploy via Docker (`Dockerfile` + `docker-compose.yml`)
- Hosting: Easypanel — rede externa `easypanel-automacoes_inteligentes`, serviço `frontend` na porta 3000
- Imagem Next.js standalone (`node server.js`), usuário não-root `nextjs`
- `NEXT_TELEMETRY_DISABLED=1` no build e runtime
- Modelo single-tenant: `ORG_ID` por ambiente, não row-level multi-tenancy

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

## Naming Patterns

- **kebab-case** para módulos TypeScript/React: `use-flow-autosave.ts`, `flow-lanes-queries.ts`, `start-node.tsx`, `reactflow-to-mermaid.ts`.
- Route Handlers do App Router: sempre `route.ts` dentro de pastas que espelham a URL (`src/app/api/processes/[id]/flowchart/lanes/route.ts`).
- Páginas: `page.tsx` por rota (`src/app/compare/page.tsx`, `src/app/processes/[id]/page.tsx`).
- Tipos de domínio separados por feature: `src/types/index.ts` (core) e `src/types/flowchart.ts` (fluxograma).
- **camelCase** para funções exportadas: `getCampaigns`, `callJsonAgent`, `applyDagreLayout`, `lintBpmConventions`.
- Prefixo **`use`** no nome da função para hooks: `useFlowAutosave`, `useNodeComments`, `useFlowLanes`.
- Helpers internos não exportados em **camelCase**: `slugify`, `attachScore`, `getPool`.
- **camelCase** para estado, refs e parâmetros: `processId`, `lastJsonRef`, `debounceMs`.
- Constantes de configuração/lookup em **PascalCase** ou **SCREAMING_SNAKE** conforme o uso:
- Enums de domínio como **union types** de string literals, não `enum` TypeScript:
- **`interface`** para entidades de domínio e payloads de API locais: `Campaign`, `Process`, `PostBody` em rotas.
- **`type`** para unions, aliases e utilitários: `AutosaveStatus`, `LaneType`, `ClassValue`.
- Importe tipos com `import type { ... } from "@/types"` (ou `@/types/flowchart`).
- Reexporte submódulos de tipos via barrel em `src/types/index.ts`: `export * from "./flowchart"`.
- Nome do componente em **PascalCase** (`Button`, `ComparePage`, `FlowchartEditor`).
- Arquivo do componente em kebab-case alinhado ao nome (`compare/page.tsx` exporta `ComparePage` como default).

## Code Style

- **Prettier:** não detectado (sem `.prettierrc`, `prettier.config.*` ou script `format` em `package.json`).
- Estilo emerge do código existente e do ESLint Next:
- Ferramenta: **ESLint 9** com config flat em `eslint.config.mjs`.
- Presets: `eslint-config-next/core-web-vitals` + `eslint-config-next/typescript`.
- Comando: `npm run lint` → executa `eslint` sem argumentos extras.
- Ignores globais: `.next/**`, `out/**`, `build/**`, `next-env.d.ts`.
- `strict: true` em `tsconfig.json`.
- Path alias obrigatório para imports internos: `@/*` → `./src/*`.
- `jsx: "react-jsx"`; `moduleResolution: "bundler"`.
- `allowJs: true`, `noEmit: true` (build pelo Next).
- Target `ES2017`; libs `dom`, `dom.iterable`, `esnext`.
- Plugin Next em `tsconfig.json` para typed routes.
- Cast defensivo em rows SQL: `row as unknown as Process` em helpers como `attachScore` (`src/lib/db/queries.ts`).

## Import Organization

- `@/components` → `src/components`
- `@/components/ui` → componentes shadcn
- `@/lib` → `src/lib`
- `@/hooks` → `src/hooks`
- `@/types` → `src/types`
- Prefira `@/` em vez de caminhos relativos longos (`../../../`).
- Use `import type` para tipos; evite import inline de tipos em meio a valores.
- Não use barrel files amplos além de `src/types/index.ts` e índices locais (`editor/node-types/index.ts`, `edge-types/index.ts`).
- Em testes Vitest, declare `vi.mock(...)` **antes** dos imports do módulo sob teste (hoisting do Vitest). Exemplo: `src/lib/db/require-auth.test.ts`.

## Error Handling

- Envolva handlers em `try/catch`.
- Validação de body: `await req.json().catch(() => null)` e checagem explícita de campos (`body?.label?.trim()`).
- Respostas de erro padronizadas:
- Auth: lance `AuthError` em `requireAuth` (`src/lib/db/require-auth.ts`); capture com `instanceof AuthError` nas rotas:
- Algumas rotas usam mensagem tipada: `error instanceof Error ? error.message : "Internal server error"` (`src/app/api/chat/route.ts`).
- Rotas que usam `pg` ou agentes: declare no topo do arquivo:
- Funções retornam `null` ou `[]` quando não há registro — não lançam para “not found” na maioria dos casos.
- Pool: `throw new Error("DATABASE_URL não configurada")` se env ausente (`src/lib/db/pool.ts`).
- Listener obrigatório no Pool: `globalThis._pgPool.on("error", ...)` para evitar crash do processo.
- Helper interno `api<T>()` lança `Error` com status e body quando `!res.ok` (`src/lib/supabase-queries.ts`).
- Funções “get by id/slug” engolem erro e retornam `null` via `try/catch` vazio (`getCampaign`, `getCampaignBySlug` em `src/lib/supabase-queries.ts`).
- `console.error("[contexto]", err)` em falhas de persistência (`use-flow-autosave.ts`, `use-flow-draft.ts`).
- Estado de erro exposto ao usuário (`AutosaveStatus: "error"`, labels em pt-BR).
- `.catch(console.error)` ocasional em `useEffect` de fetch (`src/app/processes/new/page.tsx`) — evite em código novo; prefira tratamento com estado de erro.
- `getOpenAI()` lança se `OPENAI_API_KEY` ausente.
- `callJsonAgent` lança `Error` descritivo se JSON inválido — não retorna fallback silencioso.

## Logging

- `console.error` — falhas de API, pool PostgreSQL, autosave, export XLSX.
- `console.warn` — retries de agentes, diagnósticos de linter BPM.
- Prefixe logs de subsistema: `[pg pool]`, `[use-flow-autosave]`, `[use-flow-draft]`, `[EditorCanvas]`.
- Não logue segredos nem conteúdo de `.env`.

## Comments

- Bloco de cabeçalho em rotas API explicando método e path (`/** GET / POST ... */` em `lanes/route.ts`, `catalog/systems/route.ts`).
- Invariantes de negócio e máquina de estados — ver também `.cursor/rules/flowchart-asis.mdc` para fluxograma.
- Separadores de seção em arquivos longos de queries.
- `eslint-disable-next-line` apenas com justificativa pontual (ex.: `react-hooks/exhaustive-deps` quando `persist` é estável).
- Use em hooks públicos, singletons e funções de layout/conversão não óbvias (`useFlowAutosave`, `getOpenAI`, `applyDagreLayout`).
- Documente parâmetros de opções via `interface Options` / `interface Result` em hooks — padrão em `src/hooks/use-flow-autosave.ts`, `use-flow-lanes.ts`.
- Não exija JSDoc em CRUD simples de `queries.ts`.
- Comentários e mensagens de UI/API de negócio em **português**.
- Identificadores de código e alguns erros técnicos em **inglês** (`Internal server error`, nomes de env vars).

## Function Design

- Route handlers: uma responsabilidade por método HTTP; delegue para `src/lib/db/*-queries.ts` e `src/lib/agents/*`.
- Arquivos de domínio pesado (`src/lib/mermaid-bpm.ts`, `src/lib/db/queries.ts`) concentram lógica — ao estender, prefira extrair para novo módulo em `src/lib/flowchart/` ou `src/lib/db/` em vez de inflar ainda mais um único arquivo.
- Objetos de opções nomeados para hooks e agentes: `{ processId, json, debounceMs?, enabled? }`.
- SQL parametrizado sempre com `$1, $2` via `pool.query(text, values)` — nunca concatene input do usuário em SQL.
- Whitelist de colunas PATCH via `pickAllowedUpdates(body, ALLOWED_*_COLUMNS)` (`src/lib/db/queries.ts`).
- DB: `Promise<T | null>`, `Promise<T[]>`, ou `Promise<boolean>` para deletes.
- API: `NextResponse.json(data)` ou status `201` em criação.
- Agentes JSON: tipo genérico `callJsonAgent<T>` com parse estrito.

## Module Design

- **Named exports** para bibliotecas, hooks, queries e componentes UI reutilizáveis.
- **Default export** apenas para páginas Next (`export default function ComparePage()`).
- Constantes de registry exportadas como `const` imutável: `NODE_TYPES`, `NODE_PALETTE`.
- Use com moderação: `src/types/index.ts` reexporta `./flowchart`.
- Índices locais para React Flow: `src/components/processes/flowchart/editor/node-types/index.ts`.
- Evite barrel global de `src/components` ou `src/lib`.
- `"use client"` em páginas e componentes com estado, efeitos, React Flow, dnd-kit.
- Server Components por padrão onde não há interatividade (ex.: `src/components/layout/homologacao-badge.tsx`).
- Dados: páginas client chamam `getX()` de `src/lib/supabase-queries.ts` (fetch para `/api/*`), não importam `pool` diretamente.
- Componha com primitivos em `src/components/ui/*` (`Button`, `Card`, `Dialog`).
- Variantes via `class-variance-authority` + `cn()` de `src/lib/utils.ts`.
- Ícones: `lucide-react`.
- Tema e tokens em `src/app/globals.css` (CSS variables, incluindo `--flow-node-*` para fluxograma).

| Camada | Local | Acesso |
|--------|-------|--------|
| UI | `src/components/`, `src/app/**/page.tsx` | `@/lib/supabase-queries`, hooks |
| API | `src/app/api/` | `@/lib/db/*`, `@/lib/agents/*` |
| DB | `src/lib/db/*.ts` | apenas `pool` de `pool.ts` |
| Domínio puro | `src/lib/flowchart/`, `src/lib/mermaid-bpm.ts`, `scoring-engine.ts` | sem React, sem `fetch` |
| Tipos | `src/types/` | importados por todas as camadas |

- Banco: PostgreSQL via `pg`, nunca SDK Supabase (`.cursor/rules/database-stack.mdc`).
- Fluxograma: queries só em `flowchart-queries.ts`; pipeline de 5 agentes documentado em `.cursor/rules/flowchart-asis.mdc`.
- Next.js 16: consulte `node_modules/next/dist/docs/` antes de APIs novas (`AGENTS.md`).
- Auth em rotas protegidas: `await requireAuth(req, { roles: ["admin", "analista"] })` — cobertura verificada por `src/app/api/guard-coverage.test.ts`.
- Tenant: use `getOrganizationId()` de `src/lib/org/context.ts` em queries multi-tenant de catálogo.

<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

## System Overview

```text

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

- Páginas e componentes de feature são predominantemente `"use client"`; carregam dados via `supabase-queries.ts` (nunca importam `pool` no cliente).
- Rotas API finas: parse body → `requireAuth` → chamam query/agent → `NextResponse.json`.
- Domínio central: **Organization** → **Campaign (área)** → **Process** → artefatos (responses, chat, scores, flowchart versionado, documents).
- Fluxograma AS-IS é subdomínio com máquina de estados própria, representação dual (`reactflow_json` canônico + `mermaid_definition` derivado).
- Single-tenant por deploy: `ORG_ID` em env, não row-level multi-tenancy em runtime.
- Nomes `supabase-*` são legado — não usam SDK Supabase.

## Layers

- Purpose: Rotas, formulários, dashboards, editor visual, wizard de entrevista
- Location: `src/app/`, `src/components/`
- Contains: `page.tsx`, componentes por domínio (`processes/`, `dashboard/`, `chat/`, `catalog/`, `layout/`, `ui/`)
- Depends on: `@/lib/supabase-queries`, `@/types`, hooks em `src/hooks/`
- Used by: Usuário no browser
- Purpose: Autenticação, CRUD, orquestração de agentes, upload, export
- Location: `src/app/api/**/route.ts`
- Contains: Handlers GET/POST/PATCH/DELETE; maioria com `export const runtime = "nodejs"`
- Depends on: `@/lib/db/*`, `@/lib/agents/*`, OpenAI/Miro onde aplicável
- Used by: `supabase-queries.ts`, chamadas `fetch` diretas pontuais
- Purpose: Regras de negócio puras (scoring, BPM lint, prompts, conversores, export)
- Location: `src/lib/` (exceto `db/`)
- Contains: `scoring-engine.ts`, `mermaid-bpm.ts`, `completeness.ts`, `export-xlsx/`, `flowchart/`, `agents/`, `catalog/`, `auth/`
- Depends on: `@/types`, libs npm (`@xyflow/react`, `exceljs`, etc.)
- Used by: API routes e, em casos limitados, componentes client (ex.: `completeness`)
- Purpose: SQL parametrizado via `pg`
- Location: `src/lib/db/`
- Contains: `pool.ts`, `queries.ts`, `flowchart-queries.ts`, `catalog-queries.ts`, `full-export-queries.ts`, `auth.ts`, `users-queries.ts`
- Depends on: `DATABASE_URL`, `DATABASE_SSL`, `SESSION_SECRET`
- Used by: Route handlers apenas (nunca client bundle)
- Purpose: DDL e evolução do banco
- Location: `db/migrations/*.sql` (usado em Docker/produção), `supabase/migrations/*.sql` (nome histórico, dev manual)
- Contains: tabelas `organizations`, `campaigns`, `processes`, `responses`, `scores`, `process_flowcharts`, `flow_lanes`, `flow_node_comments`, `catalog_*`, tokens Miro, `users`
- Used by: `scripts/migrate.mjs` no startup do container

## Data Flow

### Primary Request Path (leitura de processo na UI)

### Fluxograma AS-IS (editor + IA opcional)

### Entrevista / Discovery chat

### Autenticação

- Estado de servidor: PostgreSQL (fonte de verdade).
- Estado de UI: `useState`/`useEffect`/`useCallback` por página; sem Redux/Zustand global.
- Fluxograma editor: estado local React Flow + autosave debounced para API; rascunho local via `useFlowDraft`.
- Auth: cookie HTTP-only + listeners em memória (`supabase-auth.ts`).

## Key Abstractions

- Purpose: Hierarquia de discovery organizacional
- Examples: `src/types/index.ts` (`Campaign`, `Process`, `ProcessScore`), `src/lib/db/queries.ts`
- Pattern: Tipos TypeScript espelham colunas SQL; API retorna JSON idêntico aos tipos
- Purpose: AS-IS com inputs consolidados, formulário de revisão, Mermaid e React Flow
- Examples: `src/types/index.ts` + `src/types/flowchart.ts`, `src/lib/db/flowchart-queries.ts`
- Pattern: Append version + marcar anterior `superseded`; `getCurrentFlowchart` retorna versão ativa; índice único parcial `uniq_process_flowcharts_active`
- Purpose: Grafo editável no canvas (`@xyflow/react`)
- Examples: `src/types/flowchart.ts`, conversores em `src/lib/flowchart/`
- Pattern: `reactflow_json` é canônico na edição; `mermaid_definition` derivado para export e Agent 4
- Purpose: Entidades governadas (áreas, sistemas, responsáveis) escopadas por `organization_id`
- Examples: `src/types/catalog.ts`, `src/lib/db/catalog-queries.ts`, `src/app/catalog/page.tsx`
- Pattern: CRUD via `/api/catalog/*`; `getOrganizationId()` injeta tenant em queries
- Purpose: Rastreabilidade `ai_run_id` / `ai_model` em nós gerados
- Examples: `src/lib/agents/ai-run.ts`, campos `source` em `FlowNodeData`
- Pattern: `newAiRun()` no início de cada execução de agente
- Purpose: Estabilizar contrato da UI após migração off-Supabase
- Examples: `src/lib/supabase-queries.ts`, `src/lib/supabase-auth.ts`
- Pattern: Funções exportadas chamam `/api/...` com `credentials: "include"`; erros lançam `Error` com status

## Entry Points

- Location: `src/app/**/page.tsx` (20 rotas)
- Triggers: Navegação HTTP
- Responsibilities: Compor features; `/` redireciona para `/dashboard` (`src/app/page.tsx`)
- Location: `src/app/d/[slug]/page.tsx`
- Triggers: Link público da campanha (`campaigns.slug`)
- Responsibilities: Onboarding de entrevistado → cria processo → redireciona para chat
- Location: `src/app/api/**/route.ts` (~65 handlers)
- Triggers: `fetch` do browser ou integrações (Miro OAuth callback)
- Responsibilities: CRUD, AI, export, Miro OAuth, batch import
- Location: `src/proxy.ts`
- Triggers: Toda requisição exceto assets estáticos (matcher em `config`)
- Responsibilities: Redirect login, 401 em APIs protegidas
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

### UI importando lógica server-only

### Bypass da máquina de estados do fluxograma

### Nome `supabase-*` interpretado como SDK Supabase

## Error Handling

- Validação de entrada: status 400 com mensagem em português.
- `requireAuth` → 401/403 via `AuthError`.
- OpenAI ausente: 500 explícito em rotas de agentes.
- Pool: listener `'error'` no pool evita crash do processo Node (`pool.ts`).
- Autosave flowchart: 409 `StaleGenerationError` → UI de conflito (`use-flow-autosave.ts`).

## Cross-Cutting Concerns

<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:

- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
