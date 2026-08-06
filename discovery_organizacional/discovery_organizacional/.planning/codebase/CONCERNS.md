# Codebase Concerns

**Analysis Date:** 2026-06-16

## Tech Debt

**Nomenclatura histórica `supabase-*`:**
- Issue: Módulos `src/lib/supabase-queries.ts` (~768 linhas) e `src/lib/supabase-auth.ts` são wrappers de `fetch`/cookie pós-migração para PostgreSQL (`pg`). O nome sugere SDK Supabase e confunde agentes/desenvolvedores.
- Files: `src/lib/supabase-queries.ts`, `src/lib/supabase-auth.ts`
- Impact: Imports errados, documentação desatualizada, risco de reintroduzir `@supabase/supabase-js`.
- Fix approach: Renomear para `api-client.ts` / `session-client.ts` com reexports temporários, ou atualizar regras/docs de forma proeminente até rename.

**Monolitos de domínio:**
- Issue: Lógica concentrada em arquivos grandes, difíceis de revisar e testar isoladamente.
- Files:
  - `src/components/processes/flowchart/editor/canvas.tsx` (~1.000 linhas) — editor React Flow, draft, publish, conflitos
  - `src/components/processes/flowchart/approved-view.tsx` (~535 linhas) — shell do editor + IA + Miro + versões
  - `src/lib/supabase-queries.ts` (~768 linhas) — cliente HTTP monolítico para ~50 rotas
  - `src/lib/db/queries.ts` (~596 linhas) — campaigns, processes, responses, scores, stage history
  - `src/lib/mermaid-bpm.ts` (~570 linhas) — lint BPM, prompts, validação Mermaid
  - `src/lib/db/flowchart-queries.ts` (~557 linhas) — versionamento, draft, documents, geração
  - `src/lib/db/catalog-queries.ts` (~450 linhas) — catálogo org-scoped
- Impact: Regressões silenciosas, merges conflituosos, curva de onboarding alta.
- Fix approach: Extrair por subdomínio (`process-queries.ts`, `campaign-queries.ts`, hooks de canvas, submódulos de `supabase-queries` por feature) conforme novas features — não inflar arquivos existentes.

**Cliente OpenAI duplicado:**
- Issue: Sete rotas API instanciam `new OpenAI()` localmente em vez do singleton `getOpenAI()` em `src/lib/agents/openai-client.ts`.
- Files: `src/app/api/chat/route.ts`, `document-analysis/route.ts`, `batch-import/route.ts`, `video-analysis/route.ts`, `executive-report/route.ts`, `cross-reference/route.ts`, `area-intelligence/route.ts`, `src/lib/pdf-extract.ts`
- Impact: Múltiplas instâncias, configuração divergente, manutenção duplicada.
- Fix approach: Importar `getOpenAI()` / `AGENT_MODEL` do módulo central.

**Migrations manuais com nomenclatura ambígua:**
- Issue: SQL em `supabase/migrations/` (nome histórico); execução manual via `psql` ou scripts (`npm run migrate`). Prefixos duplicados (`017_catalog_*.sql` ×3, `018_*` ×2) exigem ordem correta.
- Files: `supabase/migrations/`, `scripts/migrate.mjs`, `README.md`
- Impact: Drift schema entre ambientes; deploy quebrado se migration omitida.
- Fix approach: Manter manifest de ordem no script de migrate; documentar checklist de deploy; considerar numeracao sequencial única em novas migrations.

**Escopo organizacional incompleto (Phase 4 em progresso):**
- Issue: `getOrganizationId()` em `src/lib/org/context.ts` escopa catálogo e listagem de campaigns, mas `getProcesses()` / `getProcess()` / `createCampaign()` / `getCampaignBySlug()` não filtram ou gravam `organization_id` de forma consistente. `createCampaign` insere sem `organization_id`; leituras usam `organization_id IS NULL` como fallback legado.
- Files: `src/lib/db/queries.ts`, `src/lib/db/catalog-queries.ts`, `src/lib/org/context.ts`, `supabase/migrations/017_catalog_entities.sql`
- Impact: Em deploy multi-org futuro, vazamento ou mistura de dados entre tenants; hoje single-tenant por env mas schema já preparado parcialmente.
- Fix approach: Backfill + NOT NULL em `campaigns.organization_id`; filtrar processes via join campaign→org; setar org em `createCampaign`/`createProcess`.

**Pasta `supabase/migrations` vs realidade:**
- Issue: Nome e path sugerem Supabase CLI; projeto usa PostgreSQL self-hosted.
- Impact: Confusão operacional.
- Fix approach: Alias documental ou rename para `db/migrations/` quando conveniente.

## Known Bugs

**Processos públicos sem `owner_user_id` imediato:**
- Symptoms: `POST /api/processes` (público, onboarding em `/d/[slug]`) cria processo sem `owner_user_id`. Owner só é vinculado após signup/login com `next=/chat/{processId}` via `linkProcessOwner` em `src/app/api/auth/session/route.ts`.
- Files: `src/lib/db/queries.ts` (`createProcess`), `src/app/d/[slug]/page.tsx`, `src/app/api/processes/route.ts`
- Trigger: Entrevistado inicia discovery mas não completa cadastro; processo fica órfão de owner.
- Workaround: Analistas gerenciam via roles `admin`/`analista`; `assertProcessAccess` nega `respondente` sem owner.

**Inconsistência de autorização em rotas de processo:**
- Symptoms: `GET /api/processes/[id]` usa `assertProcessAccess`; `PATCH` e `DELETE` no mesmo arquivo só checam role `admin`/`analista`, não ownership por processo.
- Files: `src/app/api/processes/[id]/route.ts`, `src/lib/db/process-access.ts`
- Trigger: Qualquer analista autenticado altera/exclui qualquer processo por UUID.
- Workaround: Ambiente interno Foursys; aceitável em V1 se analistas são confiáveis.

## Security Considerations

**Endpoints públicos intencionais (revisar antes de produção externa):**
- Risk: Superfície de ataque sem autenticação.
- Files: `src/proxy.ts` (`PUBLIC_API_ROUTES`), `src/app/api/auth/session/route.ts`, `src/app/api/campaigns/by-slug/[slug]/route.ts`, `POST` em `src/app/api/processes/route.ts`
- Current mitigation: Proxy bloqueia demais rotas `/api/*` sem cookie `sid`; signup exige senha bcrypt + policy em `src/lib/auth/password-policy.ts`.
- Recommendations: Rate limit em `POST /api/processes` e `POST /api/auth/session`; CAPTCHA ou token de campanha para criação pública de processos; auditar dados expostos em `GET /api/campaigns/by-slug/[slug]` (sem filtro org).

**Domínio de e-mail opcional:**
- Risk: `ALLOWED_EMAIL_DOMAINS` vazio permite qualquer domínio (`src/lib/auth/password-policy.ts` linha 15–20).
- Files: `src/lib/auth/password-policy.ts`
- Current mitigation: Comentário D-02 alerta para definir env em produção.
- Recommendations: Tornar obrigatório em `isProdDeploy()`; falhar boot se ausente.

**Primeiro signup vira admin:**
- Risk: `countUsers() === 0` atribui role `admin` em signup (`src/app/api/auth/session/route.ts`).
- Impact: Race ou deploy exposto permite captura de admin.
- Recommendations: Seed admin via migration/script; desabilitar signup público após bootstrap.

**Sessão HMAC sem rotação:**
- Risk: Cookie `sid` assinado com `SESSION_SECRET` (30 dias, `src/lib/db/auth.ts`); sem refresh token, revogação ou binding a user-agent.
- Files: `src/lib/db/auth.ts`
- Recommendations: Rotação de secret com grace period; tabela de sessões revogáveis para logout forçado.

**TLS PostgreSQL com `rejectUnauthorized: false`:**
- Risk: MitM em conexão DB quando `DATABASE_SSL=true`.
- Files: `src/lib/db/pool.ts`
- Recommendations: CA bundle configurável; default seguro em produção.

**Upload de documentos sem limite de tamanho:**
- Risk: `upload-document/route.ts` aceita PDF/TXT/imagem via `formData` sem cap explícito; extração pode chamar OpenAI Vision (`src/lib/pdf-extract.ts`).
- Files: `src/app/api/processes/[id]/flowchart/upload-document/route.ts`, `src/lib/pdf-extract.ts`
- Recommendations: Limite de bytes no handler; timeout; quota por processo/usuário.

**Tokens Miro por usuário:**
- Risk: OAuth tokens persistidos (migration `011_miro_oauth.sql`); comprometimento de sessão expõe boards Miro do usuário.
- Files: `src/lib/miro/oauth.ts`, `src/lib/miro/client.ts`
- Current mitigation: Rotas Miro exigem `requireAuth`.
- Recommendations: Criptografia at-rest para tokens; escopo mínimo OAuth.

**Autorização fina incompleta (`assertProcessAccess`):**
- Risk: Usada em ~7 rotas (responses, scores, chat-messages, document-analysis, GET process). Rotas de fluxograma (~25 handlers) exigem apenas `admin`/`analista` — `respondente` bloqueado do editor, mas qualquer analista acessa qualquer `processId`.
- Files: `src/lib/db/process-access.ts`, `src/app/api/processes/[id]/flowchart/**/route.ts`
- Recommendations: Middleware/helper `requireProcessAccess(req, processId)` aplicado uniformemente; testes de autorização por role+ownership.

**Guard coverage test fraco:**
- Risk: `src/app/api/guard-coverage.test.ts` verifica presença da string `requireAuth` no arquivo, não execução real do guard.
- Impact: Regressão pode remover chamada dentro de branch morto e teste passa.
- Fix approach: Testes de integração por rota ou AST check que `requireAuth` é awaited no início do handler.

## Performance Bottlenecks

**Listagens sem paginação:**
- Problem: `getProcesses()` retorna todos os processos com scores; dashboard e listagens carregam dataset completo.
- Files: `src/lib/db/queries.ts`, `src/app/api/processes/route.ts`, `src/app/processes/page.tsx`
- Cause: SQL sem `LIMIT`/`OFFSET`.
- Improvement path: Paginação cursor-based; índices em `created_at`, `campaign_id`.

**Chamadas OpenAI síncronas em request:**
- Problem: Pipeline de agentes, chat, batch-import, análise de documento/vídeo bloqueiam HTTP até resposta gpt-4o (até 2500+ tokens).
- Files: `src/lib/agents/openai-client.ts`, rotas em `src/app/api/processes/[id]/flowchart/*`, `src/app/api/chat/route.ts`
- Cause: Sem fila/worker; timeout de proxy/browser em fluxos longos.
- Improvement path: Job queue + polling/SSE; streaming onde aplicável.

**Autosave e draft:**
- Problem: `useFlowDraft` debounce 2s + localStorage; publish batch; grafos grandes serializados repetidamente.
- Files: `src/hooks/use-flow-draft.ts`, `src/hooks/use-flow-autosave.ts`, `src/components/processes/flowchart/editor/canvas.tsx`
- Cause: JSON completo a cada save; sem diff patch.
- Improvement path: Diff semântico já existe (`semantic-diff.ts`) — estender para payloads incrementais.

**Pool PostgreSQL limitado:**
- Problem: `max: 10` conexões (`src/lib/db/pool.ts`).
- Cause: Single Node process; picos de requests paralelos (batch-import, dashboard) competem.
- Improvement path: Monitorar wait time; PgBouncer; aumentar max com cautela.

## Fragile Areas

**Máquina de estados do fluxograma (human-first + legado):**
- Files: `src/components/processes/flowchart/index.tsx`, `src/app/api/processes/[id]/flowchart/start-blank/route.ts`, `.cursor/rules/flowchart-asis.mdc`, `src/lib/db/flowchart-queries.ts`
- Why fragile:
  - Bootstrap client-side chama `startBlankFlowchart` quando `state` é null — race com import Miro (`?import=miro`).
  - Estados legados (`insufficient`/`coherent`/`reviewing`) migrados in-place para `approved` no servidor; UI assume sempre `ApprovedView`.
  - Dual write: `reactflow_json` canônico + `mermaid_definition` derivado — dessincronia se conversor falhar.
  - `edit_generation` + `StaleGenerationError` — conflitos multi-aba/usuário.
  - Agent 5 persiste Mermaid mesmo com erros de linter após retry (`mermaid-generator.ts`).
- Safe modification: Seguir invariantes em `flowchart-asis.mdc`; testes em `src/lib/flowchart/round-trip.test.ts`, `semantic-diff.test.ts`; nunca acessar `process_flowcharts` fora de `flowchart-queries.ts`.
- Test coverage: Rotas flowchart parcialmente cobertas (`route.test.ts` em approve/chat/publish/reactflow/start-blank); UI/editor sem testes.

**Conversão Mermaid ↔ React Flow:**
- Files: `src/lib/flowchart/mermaid-to-reactflow.ts`, `reactflow-to-mermaid.ts`, `src/lib/mermaid-bpm.ts`
- Why fragile: Layout dagre/swimlane sensível a ordem de nós; BPM lint conservador; import Miro normalizer (`src/lib/miro/normalizer.ts`) heurístico.
- Safe modification: Adicionar fixtures golden em testes round-trip antes de alterar conversores.

**Proxy + requireAuth (dupla camada):**
- Files: `src/proxy.ts`, handlers em `src/app/api/**/route.ts`
- Why fragile: Proxy exige cookie para quase toda API; handlers repetem `requireAuth` + roles. `PUBLIC_API_ROUTES` deve estar sincronizado com `AppShell` (comentário D-16). Divergência = 401 inesperado ou rota exposta.
- Safe modification: Alterar `PUBLIC_API_ROUTES` e `PUBLIC_PAGE_PREFIXES` em par; rodar `guard-coverage.test.ts`.

**Rascunho local (localStorage):**
- Files: `src/hooks/use-flow-draft.ts`, `src/hooks/flow-draft-utils.ts`
- Why fragile: Dados por browser/dispositivo; TTL 7 dias; prompt de restore depende de `hasSemanticDiff` — perda silenciosa se usuário limpar storage.
- Test coverage: `src/hooks/use-flow-draft.test.ts` (unitário limitado).

## Scaling Limits

**Single-tenant por variável de ambiente:**
- Current capacity: Um `ORG_ID` por deploy (`src/lib/org/context.ts`); Foursys como tenant #1.
- Limit: Sem row-level multi-tenancy; segundo cliente exige novo deploy ou conclusão do escopo org em queries.
- Scaling path: Completar filtros `organization_id`; separar DB ou schema por cliente B2B.

**OpenAI gpt-4o sem rate limit interno:**
- Current capacity: Limitado apenas pela quota OpenAI e concorrência Node.
- Limit: Custo e throttling sob uso intensivo (batch-import, múltiplos agentes).
- Scaling path: Rate limit por usuário/role; fila de jobs; modelo fallback para tarefas baratas.

**Node.js single-threaded + pool 10:**
- Limit: ~10 queries simultâneas por instância; CPU-bound layout dagre no mesmo thread.
- Scaling path: Horizontal scale de containers stateless; offload layout para worker.

## Dependencies at Risk

**`pdf-parse@1.1.1` (pinned):**
- Risk: Versão fixa; marcado `serverExternalPackages` em `next.config.ts`.
- Impact: CVE ou incompatibilidade Next.js futura.
- Migration plan: Avaliar `pdfjs-dist` ou serviço externo de extração.

**`@mirohq/miro-api` declarado mas integração via `fetch`:**
- Risk: Dependência possivelmente não usada diretamente (`src/lib/miro/client.ts` usa fetch).
- Impact: Bloat e confusão de manutenção.
- Migration plan: Remover pacote se confirmado unused, ou migrar client para SDK oficial.

**Next.js 16 breaking changes:**
- Risk: Regras em `AGENTS.md` alertam APIs diferentes do training data.
- Impact: Upgrades quebram App Router, proxy, runtime flags.
- Migration plan: Consultar `node_modules/next/dist/docs/` antes de bump.

## Missing Critical Features

**CI/CD automatizado:**
- Problem: Nenhum workflow em `.github/` detectado; `npm test` e `npm run lint` não enforced em PR.
- Blocks: Regressões em auth, flowchart e migrations chegam a produção sem gate.

**Observabilidade:**
- Problem: Apenas `console.error`/`console.warn` prefixados; sem Sentry/Datadog/structured logging.
- Blocks: Diagnóstico de falhas OpenAI, pool PG e autosave em produção.

**Rate limiting e proteção de custo IA:**
- Problem: Nenhum `rateLimit` no codebase.
- Blocks: Abuso de endpoints caros (`batch-import`, `validate-input`, chat).

## Test Coverage Gaps

**Vitest presente mas cobertura narrow:**
- What's not tested: Componentes React Flow (`canvas.tsx`, `approved-view.tsx`); maioria das ~65 API routes; integração E2E; migrations contra DB real.
- Files: `vitest.config.ts`, 33 arquivos `*.test.ts`/`*.test.tsx` (db, auth, catalog, algumas rotas flowchart, hooks draft/autosave)
- Risk: Regressões visuais e de state machine no editor.
- Priority: High para flowchart publish/draft/conflict; Medium para rotas AI; Low para páginas estáticas.

**Sem runner E2E:**
- What's not tested: Fluxo completo onboarding `/d/[slug]` → chat → login → fluxograma.
- Risk: Quebras de integração proxy + cookie + client fetch.
- Priority: High antes de comercialização B2B.

**Auth documentação desatualizada:**
- What's not tested: Docs/agent rules ainda mencionam "email-only sem senha"; código atual usa bcrypt (`src/lib/db/users-queries.ts`, `src/lib/auth/password-hash.ts`).
- Risk: Decisões de segurança baseadas em premissa falsa.
- Priority: Medium — atualizar `ARCHITECTURE.md` / rules.

**Process access não testado end-to-end:**
- What's not tested: Matriz role × rota × ownership além de unit em `process-access.ts`.
- Files: `src/lib/db/process-access.ts`, rotas sem `assertProcessAccess`
- Risk: IDOR para role `respondente` ou escalada analista→processo alheio onde guard ausente.
- Priority: High

---

*Concerns audit: 2026-06-16*
