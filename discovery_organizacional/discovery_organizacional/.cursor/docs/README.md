# Orchestra — Manual de Contexto do Produto

**Última revisão:** 2026-06-22  
**Fontes:** `.planning/codebase/`, `src/`, testes Vitest

Orchestra (Discovery Organizacional) é uma plataforma B2B de **governança e mapeamento de processos** para analistas da Foursys. O fluxograma AS-IS editável é o artefato central; automação e score de potencial são recursos opcionais sobre um processo já mapeado.

## Como usar esta documentação

| Você quer… | Comece em… |
|------------|------------|
| Entender arquitetura e camadas | [architecture/overview.md](architecture/overview.md) |
| Saber o que uma tela faz | [screens/](screens/) — um arquivo por rota |
| Rastrear uma API | [api/](api/) — agrupado por domínio |
| Ver funções client (fetch) | [client/supabase-queries.md](client/supabase-queries.md) |
| Ver SQL e persistência | [lib/db/](lib/db/) |
| Fluxograma AS-IS (editor + IA) | [components/flowchart-ui.md](components/flowchart-ui.md) + [api/flowchart-endpoints.md](api/flowchart-endpoints.md) |
| Motor de importação visual | [lib/import/](lib/import/) |
| Regras Cursor (globs) | [../rules/](../rules/) |

**Manutenção:** ao alterar exports públicos, rotas ou contratos de API, atualize o doc correspondente nesta pasta.

---

## Mapa do produto (hierarquia de domínio)

```text
Organization (ORG_ID, single-tenant)
  └── Campaign (área de discovery)
        └── Process
              ├── Responses (Q11–Q20, entrevista)
              ├── Chat messages
              ├── Scores (PA, FTE, ROI)
              ├── Documents (extracted_text)
              ├── ProcessFlowchart (versionado: reactflow_json + mermaid)
              ├── Flow lanes / node comments
              └── Stage (pipeline kanban)
```

Catálogo organizacional (paralelo): **Áreas**, **Sistemas**, **Responsáveis** — escopados por `organization_id`.

---

## Telas (20 rotas)

| Rota | Doc | Auth | Papel principal |
|------|-----|------|-----------------|
| `/` | [screens/root-redirect.md](screens/root-redirect.md) | Protegida | Redirect → `/dashboard` |
| `/dashboard` | [screens/dashboard.md](screens/dashboard.md) | Protegida | KPIs e ranking |
| `/campaigns` | [screens/campaigns.md](screens/campaigns.md) | Protegida | Gestão de áreas |
| `/areas/[id]` | [screens/area-detail.md](screens/area-detail.md) | Protegida | Detalhe da área + inteligência |
| `/catalog` | [screens/catalog.md](screens/catalog.md) | Protegida | CRUD catálogo org |
| `/sistemas` | [screens/sistemas.md](screens/sistemas.md) | Protegida | Vista de sistemas |
| `/processes` | [screens/processes-list.md](screens/processes-list.md) | Protegida | Lista de processos |
| `/processes/new` | [screens/process-new.md](screens/process-new.md) | Protegida | Criar processo |
| `/processes/[id]` | [screens/process-detail.md](screens/process-detail.md) | Protegida | **Hub** do processo |
| `/pipeline` | [screens/pipeline.md](screens/pipeline.md) | Protegida | Kanban de estágios |
| `/compare` | [screens/compare.md](screens/compare.md) | Protegida | Comparar processos |
| `/report` | [screens/report.md](screens/report.md) | Protegida | Relatório executivo |
| `/simulator` | [screens/simulator.md](screens/simulator.md) | Protegida | Simulador ROI |
| `/import` | [screens/import-batch.md](screens/import-batch.md) | Protegida | Importação em lote |
| `/discovery/new` | [screens/discovery-new.md](screens/discovery-new.md) | Protegida | Nova campanha |
| `/chat/[processId]` | [screens/chat-wizard.md](screens/chat-wizard.md) | Protegida* | Wizard entrevista |
| `/d/[slug]` | [screens/public-discovery.md](screens/public-discovery.md) | **Pública** | Onboarding respondente |
| `/login` | [screens/login.md](screens/login.md) | **Pública** | Login/signup |
| `/settings` | [screens/settings.md](screens/settings.md) | Protegida (admin) | Usuários e config |
| `/integrations/miro` | [screens/miro-integration.md](screens/miro-integration.md) | Protegida | Status OAuth Miro |

\* Chat acessível após criar processo via link público ou fluxo interno.

---

## APIs (~66 endpoints)

| Domínio | Doc |
|---------|-----|
| Auth / sessão | [api/auth-session.md](api/auth-session.md) |
| Campaigns + Processes | [api/campaigns-processes.md](api/campaigns-processes.md) |
| Fluxograma AS-IS | [api/flowchart-endpoints.md](api/flowchart-endpoints.md) |
| Catálogo | [api/catalog.md](api/catalog.md) |
| Chat / discovery | [api/chat-discovery.md](api/chat-discovery.md) |
| Miro | [api/miro.md](api/miro.md) |
| Import visual | [api/import-visual.md](api/import-visual.md) |
| Batch / analytics | [api/batch-analytics.md](api/batch-analytics.md) |
| Users / settings | [api/users-settings.md](api/users-settings.md) |

---

## Biblioteca server-side (`src/lib/`)

| Módulo | Doc |
|--------|-----|
| DB core | [lib/db/core-queries.md](lib/db/core-queries.md) |
| DB flowchart | [lib/db/flowchart-queries.md](lib/db/flowchart-queries.md) |
| DB catalog + auth | [lib/db/catalog-auth-rbac.md](lib/db/catalog-auth-rbac.md) |
| DB export | [lib/db/export-queries.md](lib/db/export-queries.md) |
| Agentes IA (flowchart) | [lib/agents/flowchart-pipeline.md](lib/agents/flowchart-pipeline.md) |
| Agentes auxiliares | [lib/agents/auxiliary-agents.md](lib/agents/auxiliary-agents.md) |
| Conversores flowchart | [lib/flowchart/converters-and-layout.md](lib/flowchart/converters-and-layout.md) |
| Import engine | [lib/import/overview-and-engine.md](lib/import/overview-and-engine.md) |
| Extractors visão | [lib/import/extractors-vision.md](lib/import/extractors-vision.md) |
| Extractors SVG | [lib/import/extractors-svg.md](lib/import/extractors-svg.md) |
| Normalizer | [lib/import/normalizer.md](lib/import/normalizer.md) |
| Fidelidade | [lib/import/fidelity.md](lib/import/fidelity.md) |
| Scoring + completeness | [lib/scoring-and-completeness.md](lib/scoring-and-completeness.md) |
| Miro | [lib/miro-integration.md](lib/miro-integration.md) |
| Pipeline documentos | [lib/document-pipeline.md](lib/document-pipeline.md) |

---

## UI components (features)

| Área | Doc |
|------|-----|
| Layout / shell | [components/layout-shell.md](components/layout-shell.md) |
| Fluxograma | [components/flowchart-ui.md](components/flowchart-ui.md) |
| Catálogo | [components/catalog-ui.md](components/catalog-ui.md) |
| Dashboard | [components/dashboard-ui.md](components/dashboard-ui.md) |
| Chat | [components/chat-ui.md](components/chat-ui.md) |

---

## Hooks (fluxograma)

[hooks/flowchart-hooks.md](hooks/flowchart-hooks.md) — autosave, draft, lanes, comments, BPM lint.

---

## Stack resumida

- **Next.js 16** App Router, React 19, TypeScript strict
- **PostgreSQL** self-hosted via `pg` pool (`DATABASE_URL`) — **sem Supabase SDK**
- **OpenAI gpt-4o** — chat, agentes, visão (import PDF/PNG)
- **React Flow** — editor AS-IS; Mermaid derivado (`flowchart LR`)
- **Vitest** — testes unitários co-localizados

Ver também: `.planning/codebase/STACK.md`, `.cursor/rules/database-stack.mdc`.
