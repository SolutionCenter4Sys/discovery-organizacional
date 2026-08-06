# External Integrations

**Analysis Date:** 2026-06-16

## APIs & External Services

**AI / LLM:**
- OpenAI API — Chat de discovery, agentes de fluxograma, análise executiva, batch import, cross-reference, área intelligence, transcrição de imagens e análise de vídeo
  - SDK/Client: pacote `openai` ^6.34.0
  - Singleton central: `src/lib/agents/openai-client.ts` (`getOpenAI`, `callJsonAgent`, `callTextAgent`)
  - Modelo padrão: `gpt-4o` (`AGENT_MODEL` em `openai-client.ts`; também hardcoded em rotas legadas)
  - Auth: env var `OPENAI_API_KEY`
  - Endpoints consumidores:
    - `src/app/api/chat/route.ts` — entrevista Quick Scan / Deep Discovery / rediscovery
    - `src/app/api/document-analysis/route.ts` — análise de documentos
    - `src/app/api/video-analysis/route.ts` — análise de gravações de tela (base64 + visão)
    - `src/app/api/executive-report/route.ts` — relatório executivo
    - `src/app/api/cross-reference/route.ts` — cruzamento de processos
    - `src/app/api/area-intelligence/route.ts` — inteligência por área
    - `src/app/api/batch-import/route.ts` — importação em lote
    - `src/app/api/processes/[id]/flowchart/validate-input|review|approve|chat/route.ts` — pipeline 5 agentes
    - `src/lib/pdf-extract.ts` — OCR/transcrição de fluxogramas em imagem via visão

**Whiteboard / diagram import:**
- Miro REST API + OAuth 2.0 — Importação de frames para fluxograma AS-IS
  - SDK declarado: `@mirohq/miro-api` (não importado; HTTP via `fetch`)
  - Config: `src/lib/miro/config.ts`
  - Client: `src/lib/miro/client.ts` → `https://api.miro.com/v2/...`
  - OAuth: `https://miro.com/oauth/authorize`, token em `https://api.miro.com/v1/oauth/token`
  - Escopos: `boards:read`, `identity:read`
  - Auth env vars: `MIRO_CLIENT_ID`, `MIRO_CLIENT_SECRET`, `MIRO_REDIRECT_URI`
  - Tokens persistidos: tabela `miro_oauth_tokens` (migration `db/migrations/011_miro_oauth.sql`)
  - Rotas:
    - `GET /api/miro/auth/start` — inicia OAuth (state HMAC com `SESSION_SECRET`)
    - `GET /api/miro/auth/callback` — callback OAuth (rota pública no proxy)
    - `GET /api/miro/status` — config + token válido do usuário
    - `GET /api/miro/boards`, `GET /api/miro/boards/[boardId]/frames`
    - `POST /api/processes/[id]/flowchart/import-miro` — importa frame → nova versão `approved`
  - UI: `src/app/integrations/miro/page.tsx`

**Deferred / not integrated:**
- SharePoint — mencionado como adiado em `AGENTS.md`; sem código de integração
- Catálogo de Serviços externo — adiado; catálogo interno em PostgreSQL (`src/app/api/catalog/*`)
- Supabase — **não usado**; nomes `supabase-queries.ts` / `supabase-auth.ts` são wrappers fetch/cookie históricos

## Data Storage

**Databases:**
- PostgreSQL self-hosted
  - Connection: `DATABASE_URL`
  - TLS: `DATABASE_SSL=true|false`
  - Client: `pg` Pool singleton em `src/lib/db/pool.ts`
  - Queries modulares:
    - `src/lib/db/queries.ts` — campaigns, processes, responses, scores, chat
    - `src/lib/db/flowchart-queries.ts` — versionamento AS-IS
    - `src/lib/db/flow-lanes-queries.ts`, `flow-comments-queries.ts`
    - `src/lib/db/users-queries.ts` — usuários e RBAC
    - `src/lib/db/catalog-queries.ts` — áreas, sistemas, responsáveis (Phase 4)
    - `src/lib/db/full-export-queries.ts` — exportação consolidada
  - Migrations: `db/migrations/` via `scripts/migrate.mjs`
  - Organização single-tenant: `ORG_ID` em `src/lib/org/context.ts`

**File Storage:**
- Local/processamento em memória — uploads (PDF, TXT, PNG, JPG, vídeo) processados server-side; texto extraído gravado em PostgreSQL (`documents.extracted_text`), sem S3/Blob externo detectado
- Assets estáticos servidos de `public/` pelo Next.js

**Caching:**
- None — sem Redis/Memcached; pool PG com cache de conexões apenas (`max: 10`)

## Authentication & Identity

**Auth Provider:**
- Custom (sem OAuth social, sem Supabase Auth)
  - Implementação cookie HTTP-only `sid` com payload base64url + HMAC-SHA256 (`src/lib/db/auth.ts`)
  - Secret: `SESSION_SECRET`
  - Senhas: `bcrypt` hash/verify em `src/lib/db/users-queries.ts`
  - Política de domínio: `ALLOWED_EMAIL_DOMAINS` em `src/lib/auth/password-policy.ts`
  - RBAC: roles `admin` | `analista` | `respondente` — guard `src/lib/db/require-auth.ts`
  - Cliente browser: `src/lib/supabase-auth.ts` (fetch para `/api/auth/session`)
  - Proxy/middleware: `src/proxy.ts` — gate de páginas e APIs (401/redirect login)
  - Rotas públicas: `/login`, `/d/[slug]`, signup/login session, campanha by-slug, callback Miro
  - Deploy flag: `APP_ENV` (`HML`/`PRD`) controla cookie `Secure` via `src/lib/app-env.ts`

## Monitoring & Observability

**Error Tracking:**
- None — sem Sentry, Datadog ou similar detectado

**Logs:**
- `console.error` / `console.warn` com prefixos de subsistema (`[pg pool]`, handlers de API)
- Sem agregação centralizada ou structured logging framework

## CI/CD & Deployment

**Hosting:**
- Easypanel (Docker)
  - `docker-compose.yml` — serviço `frontend`, rede externa `easypanel-automacoes_inteligentes`
  - Alias DNS interno: `automacoes_inteligentes_discovery_organizacional_frontend`
  - `env_file: .env` (secrets no host, não commitados)

**CI Pipeline:**
- None — diretório `.github/` não detectado no repositório

**Container lifecycle:**
- `Dockerfile` multi-stage → imagem standalone Next.js
- Startup: seed org once → migrate → `node server.js`
- Porta 3000, `HOSTNAME=0.0.0.0`

## Environment Configuration

**Required env vars:**
- `DATABASE_URL` — PostgreSQL (obrigatório)
- `DATABASE_SSL` — TLS do pool
- `SESSION_SECRET` — auth cookie e state OAuth Miro (obrigatório em produção)
- `OPENAI_API_KEY` — funcionalidades de IA
- `APP_ENV` — `HML` ou `PRD`
- `ALLOWED_EMAIL_DOMAINS` — restrição de signup
- `ORG_ID` — UUID organização (obrigatório após seed Phase 4; rotas de catálogo falham sem ela)

**Optional env vars:**
- `MIRO_CLIENT_ID`, `MIRO_CLIENT_SECRET`, `MIRO_REDIRECT_URI` — integração Miro (feature desabilitada graciosamente via `isMiroConfigured()`)

**Secrets location:**
- `.env` na raiz (Docker Compose / Easypanel)
- `.env.local` para desenvolvimento local (documentado em `README.md`)
- Nunca commitar — carregados em runtime via `process.env` ou `scripts/load-env.mjs`

## Webhooks & Callbacks

**Incoming:**
- OAuth callback Miro — `GET /api/miro/auth/callback?code=...&state=...` (redirect do Miro Developer Hub, não webhook push)
- Nenhum endpoint webhook genérico (Stripe, GitHub, etc.) detectado

**Outgoing:**
- None — sem chamadas webhook de saída; integrações são request/response síncronas (OpenAI, Miro REST)

## Internal HTTP Boundary (browser ↔ server)

**Pattern:**
- UI nunca importa `pool` — usa `src/lib/supabase-queries.ts` (`fetch` tipado para ~65 Route Handlers em `src/app/api/`)
- Credenciais: `credentials: "include"` para propagar cookie `sid`
- Export XLSX gerado client-side a partir de JSON de `POST /api/processes/full-export` + `exceljs` em `src/lib/export-xlsx/`

---

*Integration audit: 2026-06-16*
