# Project Research Summary

**Project:** Orchestra — Discovery Organizacional
**Domain:** Catálogo de serviços B2B interno (ITSM-like) com storage AI-ready (pgvector + FTS) + módulo opcional de governança de capacidade (Tokens) + analytics/dashboards — extensão brownfield de plataforma existente
**Researched:** 2026-07-20
**Confidence:** MEDIUM-HIGH (schema de catálogo e retrieval de IA são HIGH — já locked em `AI-SPEC.md` com código de exemplo; schema interno do módulo Tokens é LOW — explicitamente fora do escopo do AI-SPEC e sem discuss/plan próprio ainda)

## Executive Summary

O milestone v3.0 fecha uma lacuna estrutural do Orchestra: o catálogo hoje descreve "quem e onde" (`catalog_areas`, `catalog_systems`, `catalog_responsibles`) mas não "o quê" nem "quanto custa em capacidade". A pesquisa converge em uma resposta clara: `catalog_services` é uma **entidade irmã** do catálogo existente — nunca um módulo isolado — reusando as tabelas de área/sistema via FK, com um campo `custo_tokens` nullable desde o schema inicial. Essa nullability é a decisão arquitetural central do milestone: ela garante que o Catálogo (sempre ativo) nunca dependa do módulo Tokens (opcional, feature flag), preservando o princípio human-first já travado no produto.

A abordagem recomendada é deliberadamente conservadora em ferramentas: PostgreSQL como fonte única de verdade (form UI e chatbot leem as mesmas tabelas — "dual-channel sem drift"), `pgvector` + `tsvector`/`pg_trgm` PT-BR para retrieval híbrido, e `gpt-4o` para classificação estruturada sobre uma shortlist — **nenhum framework de orquestração de IA** (LangChain/LlamaIndex/Agents SDK são explicitamente rejeitados como over-engineering para o tamanho do catálogo). O módulo Tokens segue o padrão de mercado de showback-antes-de-chargeback (5 fontes convergentes): overdraft sinaliza mas nunca bloqueia, e a arquitetura garante acoplamento em uma única direção — Tokens pode referenciar `catalog_services` via FK, mas o catálogo nunca importa nada de Tokens.

O principal risco não é tecnológico, é de **integração num brownfield já convencionado**: reaproveitar (ou não) os padrões já travados de single-tenant `ORG_ID`, `requireAuth`, soft-delete, e a separação `db/migrations` (canônico) vs `supabase/migrations` (espelho legado). A maioria dos pitfalls identificados é da forma "isso já existe de um jeito no Orchestra — não recrie outro jeito ao lado". O risco de negócio mais sensível é vazamento de `custo_tokens`/dados de ledger via payload de API quando a flag do cliente está OFF — a mitigação (filtro de serialização no server, nunca só na UI) precisa ser tratada como requisito de segurança, não só de UX.

## Key Findings

### Recommended Stack

A pesquisa de stack no disco (`STACK.md`) documenta as adições do milestone anterior (v2.5 — `mammoth`, `@plussub/srt-vtt-parser`, MinIO/S3) e **não cobre v3.0**; a fonte autorizada de stack para este milestone é `AI-SPEC.md` (já fechado), referenciada abaixo sem contradição.

**Adições de stack para v3.0 (uma linha cada):**
- `pgvector` (npm, `pgvector/pg`) — helper para `toSql`/`registerTypes` do tipo `vector` no `pg` pool; único pacote novo de produção.
- Extensões PostgreSQL `vector` + `pg_trgm` — instaladas via migration (`CREATE EXTENSION IF NOT EXISTS`); sem serviço externo, roda no mesmo `DATABASE_URL`.
- OpenAI `text-embedding-3-small` (1536 dims, cosine) — reusa singleton `getOpenAI()` existente; nenhum client novo.
- OpenAI `gpt-4o` (`AGENT_MODEL`) para classificação estruturada — reusa padrão `callJsonAgent`/Zod já usado no pipeline de fluxograma.
- **Nenhum framework de orquestração de IA** (LangChain, LlamaIndex, OpenAI Agents SDK) — decisão explícita: catálogo é dezenas–centenas de linhas estruturadas por org, não documentos não estruturados; framework só se justifica além de ~50k serviços ativos ou motor de demanda multi-turno com estado durável.
- `zod` (já em `package.json`) para validar o retorno estruturado do classify (`CatalogMatchSchema`).

### Expected Features

**Must have (table stakes) — por módulo:**

*Catálogo (sempre ativo):*
- CRUD de `catalog_services` por área, com FK para `catalog_areas` — mesma convenção de `catalog_systems`/`catalog_responsibles`
- Campos ricos TokenLab E2: `tipo_servico`, `entregavel`, `complexidade`, `frases_gatilho`, `perguntas_qualificacao`
- `custo_tokens` **nullable** desde o schema inicial — nunca `0` (zero tem significado semântico diferente de "não mensurado")
- Vínculos N:N serviço↔sistemas e serviço↔processos
- Listagem/busca/filtro por área, sistema, tipo, complexidade
- Escopo single-tenant via `organization_id`/`getOrganizationId()`

*Tokens (só quando a flag está ON):*
- Isolamento total via feature flag — com OFF, catálogo funciona 100%, nenhum JOIN obrigatório com tabelas de tokens
- Capacidade/headcount por área e período (granularidade mensal é a suposição de mercado, não validada contra material TokenLab)
- Ledger de transações append-only: reserva → débito → estorno (nunca `UPDATE` em linha existente)
- Criar demanda **não** reserva capacidade; reserva só ocorre no estado "priorizada"
- Overdraft sinaliza (badge/alerta), nunca bloqueia — nenhum guard de API rejeita por saldo insuficiente
- Showback (visibilidade de saldo por área) sem chargeback formal — chargeback é estágio de maturidade posterior, não escopo de v3.0

*Analytics:*
- Dashboard de saldo por área (capacidade vs. consumido) — só com módulo Tokens ON
- Consumo por serviço/sistema/responsável — funciona com ou sem Tokens (conta vínculos quando OFF; soma `custo_tokens` quando ON)
- Trends temporais de consumo sobre `token_ledger_entries`/eventos de classify

**Should have (differentiators):**
- Dual-channel: formulário e chatbot em linguagem natural sobre a mesma fonte de verdade (`catalog_services`), roteando pela mesma query — nunca uma tabela paralela de "intents"
- Classificação assistida por IA a partir de texto livre, com top-N candidatos e confiança — analista sempre confirma antes de vincular a um processo
- Trilha de auditoria do ledger (quem reservou o quê, quando)
- Heatmaps de demanda e funis de conversão (criada→priorizada→executada→concluída) — "profundidade de data science" citada como objetivo de médio prazo
- Exportação XLSX de dashboards, reaproveitando `src/lib/export-xlsx/` existente (sem nova dependência)

**Defer (v2+ / anti-features explícitos):**
- Workflow de aprovação multi-nível para publicar serviço — overengineering para a equipe pequena da Foursys
- Precificação dinâmica de `custo_tokens` via IA — automatizar custo antes de estabilizar o modelo manual quebra a credibilidade do showback
- Canal WhatsApp para o chatbot — fora do escopo explícito do domínio TokenLab
- Bloqueio automático de novas demandas por saldo negativo — contradiz a regra de negócio "overdraft nunca bloqueia"
- Integração de billing real / chargeback para P&L — fora do escopo do produto ("sem billing in-app")
- Construtor de dashboard genérico (BI configurável) — um conjunto pequeno e bem desenhado de dashboards fixos cobre o objetivo sem o custo de um motor de BI
- Dashboards em tempo real (websocket) — cadência de gestão é diária/semanal, não segundos
- **Governança de agentes de IA (painel admin de auditoria/custos de LLM)** — placeholder explícito de fase futura; não deve gerar nenhuma tabela, rota ou lógica real neste milestone; é "outro produto" ainda não especificado

### Architecture Approach

v3.0 adiciona uma família de entidades nova (`catalog_services` + N:N + embeddings) que reusa `catalog_areas`/`catalog_systems`/`catalog_responsibles`/`processes`, um motor de retrieval híbrido (pgvector + FTS → gpt-4o classify), um módulo Tokens inteiramente novo e desacoplado por feature flag (schema próprio, sem FK reversa do catálogo), e uma camada de analytics que é a **única** componente autorizada a ler dos dois lados. Nenhuma tabela existente é alterada além da coluna nullable `custo_tokens`; não há migração destrutiva. O núcleo (`/catalog` CRUD, fluxograma, scoring) continua funcionando com `OPENAI_API_KEY` ausente e com o módulo Tokens OFF.

**Componentes principais:**
1. `catalog-services-queries.ts` / `catalog-retrieval-queries.ts` — CRUD AI-agnóstico e SQL de shortlist híbrido, ambos únicos pontos de escrita/leitura em `catalog_services`
2. `src/lib/catalog/{compose-service-document,embed-service,classify-request}.ts` — pipeline de compose→embed→classify, síncrono no write path (MVP)
3. `src/lib/tokens/module-flag.ts` (`isTokensModuleEnabled()`) — única fonte de verdade do flag no server, seguindo o precedente já existente `isMiroFeatureEnabled()`
4. `src/lib/analytics/analytics-service.ts` — facade única que decide a fonte (catálogo-only vs. +ledger) por flag; nenhum outro consumidor importa `tokens-analytics-queries.ts` diretamente

**Regra de acoplamento inegociável:** Tokens pode fazer FK para `catalog_services.id`; o Catálogo nunca faz FK ou JOIN para tabelas Tokens. A flag é checada em duas camadas (server = enforcement real via env var; client = cosmético/nav), mas a API sempre revalida no server antes de qualquer query.

### Critical Pitfalls

1. **Backlog de demandas escrevendo direto no ledger** — reclassificação de uma demanda pendente não pode gerar/alterar `ledger_entries`; só estado terminal (confirmado/executado) gera entrada, e entradas são imutáveis (correção = compensação, nunca `UPDATE`).
2. **Overdraft implementado com bloqueio hard por engano** — todo `if (saldo < custo) throw` no caminho de escrita do ledger transforma showback em chargeback de fato; testar explicitamente que saldo negativo retorna 200/201.
3. **Flag do módulo Tokens vazando pelo payload da API de catálogo/classify** — "esconder no front" não basta; `custo_tokens` e rotas de ledger devem ser omitidos/`null` na serialização do server quando a flag está OFF, com teste de contrato (snapshot de payload) cobrindo o caso.
4. **Flag modelada como toggle multi-tenant** quando o deploy é single-tenant por `ORG_ID` — "habilitável por cliente" significa por deployment (env var), não uma tabela `feature_flags` com admin UI; seguir o precedente `isMiroFeatureEnabled()`.
5. **Extensão `pgvector`/`pg_trgm` não disponível no Postgres self-hosted de produção (Easypanel)** — validar em spike, antes do planning da fase de IA, se a imagem/privilégio do usuário de banco permite `CREATE EXTENSION vector`; catálogo básico deve continuar funcional sem IA se a extensão não puder ser instalada.

## Implications for Roadmap

Numeração contínua: v2.9 terminou na Phase 51 → **v3.0 inicia na Phase 52**.

### Phase 52: Schema catálogo de serviços + CRUD
**Rationale:** tudo depende de `catalog_services` existir — inclusive a FK futura do Tokens; é o gate de entrada do milestone.
**Delivers:** migration `020_catalog_services.sql` (extensions + tabelas + N:N); `catalog-services-queries.ts`; API CRUD; tab "Serviços" em `/catalog` (sem IA).
**Addresses:** CAT-01, CAT-02, CAT-03 (nullable), CAT-04, CAT-05, CAT-06, CAT-07.
**Avoids:** Pitfall 2 (nomenclatura "token"), Pitfall 3 (docs desatualizados dizendo catálogo fora de escopo), Pitfall 4 (soft-delete inconsistente), Pitfall 14 (migration só em um diretório).

### Phase 53: Storage AI-ready — compose + embeddings
**Rationale:** o motor de classify (Phase 54) consome o índice vetorial; sem documento composto e embedding estável não há shortlist semântico.
**Delivers:** `compose-service-document.ts`; `embed-service.ts`; sync-on-write; testes de estabilidade de `content_hash` e remoção de embedding no soft-delete.
**Uses:** `pgvector`, `text-embedding-3-small`, `getOpenAI()` existente.
**Implements:** Pattern 1 (Sync-on-write embedding).

### Phase 54: Classify API + eventos
**Rationale:** depende do índice de Phase 53; introduz o contrato de retrieval híbrido antes que o catálogo cresça.
**Delivers:** `catalog-retrieval-queries.ts` (hybrid lexical+semantic); `classify-request.ts`; tabela `catalog_classify_events`; `POST /api/catalog/classify`; testes Zod anti-hallucination.
**Addresses:** CAT-08 (dual-channel), CAT-09 (classificação IA).
**Avoids:** Pitfall 8 (drift dual-channel), Pitfall 10 (extensão pgvector ausente em PRD — spike de infra antes do plan), Pitfall 11 (embed síncrono quebrando CRUD).

### Phase 55: Módulo Tokens — schema + flag + CRUD
**Rationale:** só precisa da tabela de serviços (Phase 52), não do motor de IA — paralelizável com 53–54 se houver capacidade de time.
**Delivers:** migration `021_tokens_module.sql`; `module-flag.ts` (`TOKENS_MODULE_ENABLED` env var); `tokens-queries.ts`; API `/api/tokens/*` (404 se OFF); nav condicional; `custo_tokens` oculto/exibido por flag no form.
**Addresses:** TOK-01 a TOK-05.
**Avoids:** Pitfall 5 (overdraft bloqueando), Pitfall 6 (flag vazando no payload), Pitfall 7 (flag multi-tenant desnecessária).
**Research flag:** schema interno de ledger/capacidade/demandas é explicitamente fora do escopo do `AI-SPEC.md` (Non-goal) — exige discuss/plan próprio antes de codificar; esta fase só fixa a fronteira (FK + flag).

### Phase 56: Analytics — catálogo-only
**Rationale:** a facade precisa existir e funcionar com o flag OFF antes de aprender a mesclar uma segunda fonte — valida o cenário "cliente sem Tokens" antes de complicar com ledger.
**Delivers:** `catalog-analytics-queries.ts` (cobertura, funil de `catalog_classify_events`, heatmap área×sistema); `analytics-service.ts` (facade, ainda sem branch real); painéis no dashboard.
**Addresses:** ANL-02.
**Avoids:** Pitfall 9 (dashboards misturando estados/namespaces de métrica), Pitfall 13 (dashboard bypassando `assertProcessAccess`/`requireAuth`).

### Phase 57: Analytics — Tokens (flag ON)
**Rationale:** depende de Tokens (55) e da facade já validada (56).
**Delivers:** `tokens-analytics-queries.ts` (saldo, consumo, showback); branch real na facade; painéis condicionais no dashboard.
**Addresses:** ANL-01, ANL-03.
**Research flag:** confirmar com produto se "showback" é por área, por responsável, ou ambos antes de fechar a query de agregação.

### Phase 58: Polish + regressão + docs
**Rationale:** por último, para não travar entregas incrementais em regressão de ponta a ponta prematura.
**Delivers:** Vitest E2E do fluxo completo (CRUD→embed→classify); `npm run test:regression` verde; docs `.cursor/docs/` (client APIs, rotas, screens) atualizadas por regra de manutenção do projeto.
**Avoids:** Pitfall 18 (scope creep de governança de agentes — explicitamente fica para fase futura).

### Phase Ordering Rationale

- Schema + CRUD (52) primeiro porque tudo depende de `catalog_services` existir, inclusive a FK do Tokens.
- Embeddings (53) antes de classify (54) porque classify consome o índice vetorial.
- Tokens (55) é paralelizável com 53–54 (só depende de 52), mas sequenciar é mais seguro para um único fluxo de trabalho.
- Analytics catálogo-only (56) antes de Analytics Tokens (57) valida a facade com flag OFF antes de somar uma segunda fonte.
- Governança de agentes de IA (seção D do FEATURES.md) **não entra no roadmap de v3.0** — é um placeholder explícito para outro produto; nenhuma fase acima cria tabela, rota ou lógica para isso.

### Research Flags

Precisam de `/gsd-plan-phase --research-phase <N>` durante o planning:
- **Phase 55 (Módulo Tokens — schema + flag + CRUD):** schema interno completo do ledger/capacidade/demandas está fora do `AI-SPEC.md` (Non-goal explícito) — precisa de discuss/plan dedicado antes de codificar o modelo de dados interno.
- **Phase 54 (Classify API):** se o volume de serviços por área ultrapassar ~30 ativos, validar `hnsw.ef_search` antes de produção (stuffing threshold já citado no AI-SPEC).
- **Phase 57 (Analytics Tokens):** granularidade de showback (área vs. responsável vs. ambos) não está fechada.

Fases com padrões já bem documentados (podem pular research-phase):
- **Phase 52 e 53:** schema de catálogo + retrieval já especificado e locked em `AI-SPEC.md`, com SQL/TypeScript de exemplo.
- **Phase 56:** reusa `recharts` já na stack e o padrão de facade já desenhado em `ARCHITECTURE.md`.

## Confidence Assessment

| Área | Confiança | Notas |
|------|------------|-------|
| Stack (v3.0 específico) | MEDIUM | `STACK.md` em disco cobre v2.5 (mammoth/VTT/MinIO), não v3.0; stack real do milestone vem do `AI-SPEC.md` (HIGH internamente, mas não é um documento de "stack research" formal) |
| Features | MEDIUM-HIGH | Padrões de mercado (ServiceNow/Freshservice/InvGate/Serviceware/CostPerform/Google FinOps) cruzados com domínio TokenLab fornecido pelo usuário; codebase não pôde ser auditado na sessão do FEATURES.md (ver Gaps) |
| Architecture | HIGH | Camadas, convenções e module boundary já mapeados diretamente no código (`catalog-queries.ts`, `org/context.ts`) e locked em `AI-SPEC.md` |
| Pitfalls | HIGH | Codebase inspecionado diretamente (`catalog-queries.ts`, `org/context.ts`, `miro/feature.ts`, `scoring-engine.ts`, migrations reais) |

**Overall confidence:** MEDIUM-HIGH — a fronteira arquitetural (catálogo sempre-on vs. Tokens opt-in) e o motor de IA estão HIGH; o schema interno do módulo Tokens (ledger/capacidade/demandas) é o maior ponto de incerteza e está explicitamente fora do escopo fechado até agora.

### Gaps to Address

- **`STACK.md` desatualizado para v3.0:** o arquivo em disco documenta as adições de v2.5 (documentos/storage). Antes de fechar o roadmap, gerar ou renomear um `STACK.md` específico de v3.0 (ou apontar explicitamente para `AI-SPEC.md` como fonte de stack) para não confundir o roadmapper.
- **Schema interno do módulo Tokens não fechado:** `tokens_capacity`/`tokens_ledger`/`tokens_balances` (colunas, granularidade de período, regras de showback) precisam de discuss/plan dedicado na Phase 55 — tratado como research flag, não como bloqueio do roadmap geral.
- **Mecanismo de feature flag confirmado como env var, não tabela:** `FEATURES.md` levantou isso como decisão pendente; `ARCHITECTURE.md`/`PITFALLS.md` já resolvem na direção de `TOKENS_MODULE_ENABLED` (env), seguindo o precedente `isMiroFeatureEnabled()` — tratar como decisão fechada para o roadmap, documentar em Key Decisions do `PROJECT.md`.
- **Disponibilidade de `pgvector` em produção (Easypanel) não validada:** spike de infraestrutura recomendado antes do planning da Phase 54, não durante a execução.
- **Viabilidade de heatmap nativo em `recharts` não confirmada:** pode exigir componente customizado; impacta estimativa de complexidade de ANL-04 (fica em Future Consideration v4+, não bloqueia v3.0).

## Sources

### Alta confiança
- `.planning/research/v3.0-catalog-ai-storage/AI-SPEC.md` — schema de `catalog_services`, retrieval híbrido, module boundary (locked, referência primária de stack e implementação de IA)
- `.planning/research/ARCHITECTURE.md` — integração brownfield, build order, module boundary Tokens
- `.planning/research/PITFALLS.md` — codebase inspecionado (`catalog-queries.ts`, `org/context.ts`, `miro/feature.ts`, `scoring-engine.ts`, migrations `db/migrations/`)
- `.planning/PROJECT.md` — milestone v3.0, Key Decisions, Out of Scope, glossário token=1h

### Média confiança
- `.planning/research/FEATURES.md` — padrões de mercado ServiceNow/Freshservice/InvGate (dual-channel catálogo), Serviceware/CostPerform/Google FinOps (showback antes de chargeback)
- [pgvector README](https://github.com/pgvector/pgvector) — filtering, HNSW, hybrid search
- [OpenAI Structured Outputs](https://platform.openai.com/docs/guides/structured-outputs) — schema adherence vs JSON mode

### Baixa confiança / não verificado
- `.planning/research/STACK.md` — cobre v2.5, não v3.0 (gap sinalizado acima)
- Estado exato do schema real `catalog_areas`/`catalog_systems`/`catalog_responsibles` em produção — `FEATURES.md` não pôde auditar `src/` na sua sessão; `PITFALLS.md` e `ARCHITECTURE.md` já supriram essa lacuna via inspeção direta de código

---
*Research completed: 2026-07-20*
*Ready for roadmap: yes (com research flags nas Phases 54, 55, 57)*
