# Technology Stack

**Analysis Date:** 2026-06-16

## Languages

**Primary:**
- TypeScript 5 — Todo o código de aplicação em `src/` (pages, API routes, libs, componentes)
- SQL — Schema e migrations em `db/migrations/` (canônico) e `supabase/migrations/` (legado espelhado)
- CSS — Estilos globais e tokens de design em `src/app/globals.css` (Tailwind v4 + variáveis CSS)

**Secondary:**
- JavaScript (ESM) — Scripts operacionais em `scripts/` (`migrate.mjs`, `seed-org-once.mjs`, helpers)
- HTML — Assets estáticos de demo em `public/` (ex.: `public/demo-processo-conciliacao-fiscal.html`)

## Runtime

**Environment:**
- Node.js 20 (`node:20-bookworm-slim` no `Dockerfile`)
- Next.js App Router com `export const runtime = "nodejs"` nas API routes que acessam banco, PDF, OAuth ou crypto

**Package Manager:**
- npm (scripts em `package.json`)
- Lockfile: presente (`package-lock.json`)

## Frameworks

**Core:**
- Next.js 16.2.4 — App Router, Route Handlers em `src/app/api/`, output `standalone` em `next.config.ts`
- React 19.2.4 — UI client-side (`"use client"` nas páginas interativas)

**Testing:**
- Vitest 3.2.4 — Runner unitário; config em `vitest.config.ts` (`environment: "node"`, alias `@/*`)
- Comando: `npm test` → `vitest run`
- 32 arquivos `*.test.ts` em `src/` e `scripts/` (sem Playwright/Jest)

**Build/Dev:**
- ESLint 9 — `eslint.config.mjs` com `eslint-config-next` (core-web-vitals + typescript)
- Tailwind CSS 4 — via `@tailwindcss/postcss` em `postcss.config.mjs`
- shadcn/ui 4 — Configurado em `components.json` (style `base-nova`, `@base-ui/react`, `lucide-react`)
- Docker multi-stage — `Dockerfile` (builder + runner) para deploy containerizado

## Key Dependencies

**Critical:**
- `pg` ^8.20.0 — Driver PostgreSQL; pool singleton em `src/lib/db/pool.ts` (`max: 10`, listener `'error'` obrigatório)
- `openai` ^6.34.0 — Chat de discovery, agentes de fluxograma, análise de documentos/vídeo; singleton em `src/lib/agents/openai-client.ts` (modelo `gpt-4o`)
- `next` 16.2.4 — Framework full-stack
- `react` / `react-dom` 19.2.4 — Renderização UI
- `bcrypt` ^6.0.0 — Hash de senhas em `src/lib/db/users-queries.ts`

**Flowchart & diagramming:**
- `@xyflow/react` ^12.10.2 — Editor visual de fluxogramas (`src/components/processes/flowchart/editor/`)
- `@dagrejs/dagre` ^1.1.8 — Layout automático de nós (`src/lib/flowchart/layout-dagre.ts`, `swimlane-layout.ts`)
- `mermaid` ^11.15.0 — Renderização de diagramas BPM (`src/components/processes/flowchart/mermaid-canvas.tsx`)
- `markmap-lib` / `markmap-view` ^0.18.12 — Visualização mapa mental (`src/components/processes/flowchart/mindmap-view.tsx`)

**Document & export:**
- `pdf-parse` 1.1.1 — Extração de texto PDF server-side; marcado como `serverExternalPackages` em `next.config.ts`
- `cheerio` ^1.2.0 — Parsing HTML na normalização de import Miro (`src/lib/miro/normalizer.ts`)
- `exceljs` ^4.4.0 — Exportação XLSX multi-aba (`src/lib/export-xlsx/`)
- `jspdf` ^2.5.2 — Exportação PDF client-side de fluxogramas (`src/components/processes/flowchart/export-menu.tsx`)

**Integrations (declared):**
- `@mirohq/miro-api` ^2.2.4 — Declarado em `package.json`; integração Miro usa `fetch` direto em `src/lib/miro/client.ts` (SDK não importado em runtime)

**UI & interaction:**
- `@dnd-kit/core` + `@dnd-kit/sortable` — Drag-and-drop em listas/tabelas
- `recharts` ^3.8.1 — Gráficos no dashboard
- `react-markdown` ^9.1.0 — Renderização Markdown em comentários e chat
- `sonner` ^2.0.7 — Toasts
- `class-variance-authority`, `clsx`, `tailwind-merge` — Utilitários de classes CSS (`src/lib/utils.ts`)

**Tooling / meta:**
- `@opengsd/get-shit-done-redux` ^1.1.0 — Dependência GSD no projeto

## Configuration

**Environment:**
- Variáveis lidas via `process.env` em runtime Node.js
- Arquivo `.env` presente na raiz (Docker Compose via `env_file: .env` em `docker-compose.yml`)
- `.env.local` documentado em `README.md` para desenvolvimento local
- Scripts de migrate carregam `.env` / `.env.local` via `scripts/load-env.mjs` (shell env tem precedência)

**Key configs required:**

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

**Build:**
- `next.config.ts` — `output: "standalone"`, `serverExternalPackages: ["pdf-parse"]`
- `tsconfig.json` — Target ES2017, `strict: true`, `moduleResolution: "bundler"`, alias `@/*` → `./src/*`
- `postcss.config.mjs` — Plugin `@tailwindcss/postcss`
- `components.json` — Registro shadcn/ui (aliases, CSS vars, icon library)
- `eslint.config.mjs` — Lint Next.js + TypeScript
- Build Docker usa Webpack explicitamente: `npm run build` → `next build --webpack` (Turbopack evitado por bindings nativos SWC em container)

**Database migrations:**
- Canônico: `db/migrations/` (000–018+), aplicado via `npm run migrate`
- Legado espelhado: `supabase/migrations/` (nome histórico; não usa CLI Supabase)
- Brownfield: `npm run migrate:baseline` marca 000–011 sem executar SQL
- Docker startup: `node scripts/seed-org-once.mjs && node scripts/migrate.mjs && node server.js`

## Platform Requirements

**Development:**
- Node.js 20+
- PostgreSQL acessível via `DATABASE_URL`
- `npm install` + `npm run dev` (porta 3000)
- Migrations aplicadas via `npm run migrate` ou manualmente via `psql`

**Production:**
- Deploy via Docker (`Dockerfile` + `docker-compose.yml`)
- Hosting: Easypanel — rede externa `easypanel-automacoes_inteligentes`, serviço `frontend` na porta 3000
- Imagem Next.js standalone (`node server.js`), usuário não-root `nextjs`
- `NEXT_TELEMETRY_DISABLED=1` no build e runtime
- Modelo single-tenant: `ORG_ID` por ambiente, não row-level multi-tenancy

---

*Stack analysis: 2026-06-16*
