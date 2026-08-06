# Domain Pitfalls

**Domain:** Catálogo de serviços por área + storage AI-ready (pgvector/FTS) + módulo Tokens (capacidade, feature flag) + analytics/dashboards — adicionados a uma plataforma brownfield de mapeamento de processos (Orchestra v3.0)
**Researched:** 2026-07-20
**Confidence:** HIGH — codebase inspecionado (`catalog-queries.ts`, `org/context.ts`, `miro/feature.ts`, `scoring-engine.ts`, migrations `db/migrations/`) + `AI-SPEC.md` (v3.0 catalog-ai-storage) + `PROJECT.md`/`MILESTONES.md` + pitfalls documentados de `pgvector` (README oficial) + material de domínio TokenLab citado no milestone

**Nota de enquadramento:** este não é greenfield TokenLab. O risco dominante aqui é **integração** — encaixar um dicionário de serviços, um índice vetorial e um ledger comercial opcional dentro de convenções já travadas (`catalog_areas` single-tenant, `ORG_ID` por env, human-first, `requireAuth`, migrator allowlist de `reactflow_json`, dual `db/migrations` + `supabase/migrations`). A maioria dos pitfalls abaixo é "isso já existe de um jeito no Orchestra — não recrie outro jeito ao lado".

---

## Critical Pitfalls

### Pitfall 1: Backlog de demandas (reclassificação) escrevendo direto no ledger de capacidade

**What goes wrong:**
O motor de classificação (AI-SPEC §4.7) resolve um pedido em NL para um `service_id`, mas o fluxo de negócio real do TokenLab tem uma etapa intermediária de **backlog/demanda** antes de qualquer consumo confirmado ser debitado do saldo. Se a reclassificação de uma demanda (analista corrige o serviço escolhido, ou reabre um chamado) escrever diretamente nas tabelas de ledger/saldo em vez de atualizar a demanda pendente, o saldo de capacidade passa a refletir decisões provisórias — um "talvez" no backlog é contabilizado como "consumido" antes de qualquer confirmação.

**Why it happens:**
É tentador reaproveitar a mesma tabela para "pedido" e "consumo confirmado" porque ambos referenciam `service_id` + `custo_tokens`. O AI-SPEC já modela o classify como retorno de DTO para "form fill" — não como transação de ledger — mas nada impede um dev de v3.0 acoplar `POST /api/catalog/classify` (ou a tela de demandas) a um `INSERT` de débito direto "para simplificar".

**Consequences:**
- Saldo mostra consumo que nunca foi executado (reclassificação some, débito fica).
- Analista reclassifica um chamado 3x e o cliente vê 3 débitos.
- Dashboards de showback ficam inauditáveis — não há como reconstruir "o que foi pedido" vs "o que foi cobrado".

**How to avoid:**
1. Modelar **duas fases** explícitas desde o schema: `demands` (backlog, mutável, reclassificável sem custo) → `ledger_entries` (append-only, escrito só na confirmação/execução).
2. Reclassificação de uma demanda em estado `pending`/`draft` nunca toca o ledger; só demandas em estado terminal (`confirmed`/`executed`) geram `ledger_entries`, e são **imutáveis** depois (correção = nova entrada compensatória, nunca UPDATE).
3. Auditoria: toda linha de ledger carrega `demand_id` + `service_id` + `ai_run_id` (se classificada por IA) para rastreabilidade, seguindo o padrão já existente de `newAiRun()`/`ai_run_id` em nós gerados.

**Warning signs:**
- Uma única tabela serve para "pedido" e "saldo".
- `UPDATE` em linha de ledger (deveria ser append-only).
- Endpoint de classify tem side-effect de débito.

**Phase to address:** **Módulo Tokens — Ledger & Backlog** (fase própria, depois do catálogo estável; nunca dividir ledger entre a fase de classify e a fase de capacidade).

---

### Pitfall 2: Colisão de nomenclatura "token" sem disciplina de código, não só de glossário

**What goes wrong:**
O glossário do milestone já trava "token = 1h nominal de capacidade" (≠ BPMN token, ≠ crypto). Mas o risco real não é conceitual — é o **código**: o projeto já usa "token" em outros contextos (ex.: tokens de sessão/cookie `sid`, tokens OAuth do Miro em `miro_oauth`/migration `011_miro_oauth.sql`, e potencialmente "token" como conceito de fluxo BPMN em discussões futuras de motor de execução). Sem convenção de nomenclatura de símbolos, `TokenBalance`, `TokenService`, `useTokens()` genéricos colidem semanticamente com `SESSION_SECRET`/cookie `sid` e com qualquer BPMN token ao ler o código, não a doc.

**Why it happens:**
O nome do produto ("Tokens") é a palavra mais natural para variáveis — só o glossário documenta a intenção, o TypeScript não.

**Consequences:**
- Grep por "token" retorna sessão + OAuth + capacidade misturados; onboarding de novo analista/dev confuso.
- Erros de leitura de código levam a bugs (ex.: dev futuro tenta "invalidar token" pensando em capacidade quando é sessão).

**How to avoid:**
1. Namespace explícito em código: `capacityTokens`, `custo_tokens` (já no AI-SPEC), módulo `src/lib/tokens/` reservado só para capacidade; nunca `Token` sozinho como tipo exportado.
2. `catalog_services.custo_tokens` já é column name intencional (AI-SPEC 4.2) — manter esse padrão de prefixo em toda tabela/campo novo (`tokens_ledger`, `tokens_balance`, não `ledger`/`balance` genérico que colide com scoring).
3. Adicionar ao `.cursor/docs` uma nota "token = capacidade (glossário)" linkada de qualquer arquivo que declare `Token*`.

**Warning signs:**
- `import { Token } from ...` sem prefixo.
- PR que renomeia `sid` cookie ou algo OAuth citando "token" do módulo Tokens por engano no code review.

**Phase to address:** **Catálogo de Serviços — Schema & CRUD** (convenção travada na primeira fase que introduz `custo_tokens`; documentar antes do módulo Tokens existir).

---

### Pitfall 3: `PROJECT.md`/docs desatualizados dizendo "Catálogo de Serviços fora de escopo" travam decisões e código

**What goes wrong:**
O milestone explicitamente reabre um Out of Scope anterior ("SharePoint e Catálogo de Serviços adiados"). Documentação espalhada (`.cursor/docs/`, comentários de código, `AGENTS.md` cacheado em memória do agente, `CLAUDE.md`) pode ainda carregar a frase antiga. Um agente IA ou dev que confia em docs desatualizados recusa trabalho, recria uma tabela "services" paralela pensando que catálogo nunca existiu, ou mistura SharePoint (que **continua** fora) com Catálogo (que **entra**) por estarem na mesma frase histórica.

**Why it happens:**
`AGENTS.md`/`PROJECT.md` são regras "always applied" injetadas em todo agente — se um bloco antigo não for atualizado na transição de milestone, a contradição vive ao lado da versão nova.

**Consequences:**
- Trabalho duplicado: alguém cria `services` table nova quando `catalog_areas` já deveria ser reusada (viola decisão travada "v3.0: reusar `catalog_areas`").
- Feature reimplementada com nome diferente do que a doc de API espera, quebrando `.cursor/docs` como fonte de verdade.

**How to avoid:**
1. Na abertura do milestone, `PROJECT.md` já foi atualizado (confirmado: "SharePoint permanece fora; Catálogo de Serviços **entra** em v3.0") — garantir que **toda** menção histórica em `.cursor/docs/` e regras always-applied seja revisada na mesma PR que remove o Out of Scope antigo, não depois.
2. Regra de manutenção do produto já exige atualizar doc ao mudar exports/rotas/contratos — aplicar isso retroativamente ao mover Catálogo de "fora" para "dentro".
3. Grep de `SharePoint|Catálogo de Serviços.*adiad` no repo antes de iniciar Phase 1 do milestone.

**Warning signs:**
- Dois lugares dizendo coisas diferentes sobre o mesmo escopo.
- Nova tabela SQL para "serviços" sem FK para `catalog_areas`.

**Phase to address:** **Catálogo de Serviços — Schema & CRUD** (gate de entrada: doc sweep antes do primeiro CRUD).

---

### Pitfall 4: Soft-delete inconsistente entre catálogo existente (hard-delete) e `catalog_services` (soft-delete + embeddings)

**What goes wrong:**
`catalog-queries.ts` hoje faz **hard `DELETE`** em `catalog_areas`/`catalog_systems`/`catalog_responsibles` (sem coluna `ativo`). O AI-SPEC modela `catalog_services.ativo BOOLEAN` como soft-delete **obrigatório** (a IA precisa saber excluir inativos do índice). Se o time aplicar o padrão errado — hard-delete em `catalog_services` (perde histórico/FK de ledger) ou soft-delete "esquecido" nas entidades antigas (área continua deletável mesmo com serviços vinculados) — dois bugs simétricos aparecem: (a) apagar um serviço com histórico de demanda quebra FK/auditoria; (b) apagar uma `catalog_area` com serviços vinculados deixa `catalog_services.area_id` orfão.

**Why it happens:**
Duas convenções coexistindo sem uma regra explícita de "quem pode ser hard-deleted e quem não pode" documentada — o time copia o padrão mais próximo no editor (área/sistema) sem notar que serviço tem consequência de IA (embeddings) e potencialmente de ledger.

**Consequences:**
- Embeddings órfãos poluem ANN (pitfall já citado no AI-SPEC #2) se soft-delete não disparar `DELETE FROM catalog_service_embeddings`.
- `catalog_areas`/`catalog_systems` continuam sem proteção contra exclusão quando há serviços dependentes (o código atual só tem stub `countProcessesUsingArea` retornando `0` — **placeholder não implementado**).

**How to avoid:**
1. `catalog_services`: sempre soft-delete (`ativo=false`), nunca `DELETE` direto; hook obrigatório remove linha de `catalog_service_embeddings` no mesmo request (AI-SPEC §4.11 já dá o padrão — seguir literalmente).
2. Antes de permitir hard-delete de `catalog_areas`/`catalog_systems`, implementar de fato a contagem de serviços vinculados (não deixar o stub `return 0` sobreviver ao milestone) e bloquear/avisar exclusão com dependentes — mesmo padrão que já existe para `countProcessesUsingSystem`.
3. Vitest: soft-delete de serviço → linha de embedding removida (já listado no checklist do AI-SPEC — não pular).

**Warning signs:**
- `deleteCatalogService` chamando `pool.query("DELETE FROM catalog_services ...")`.
- `countProcessesUsingArea` ainda retornando stub `0` depois do milestone de catálogo de serviços.

**Phase to address:** **Catálogo de Serviços — Schema & CRUD**.

---

### Pitfall 5: Overdraft (showback) implementado com bloqueio hard por engano

**What goes wrong:**
O milestone define que o módulo Tokens é **showback**, não chargeback com bloqueio (`Out of Scope`: "quota/teto por SKU, mint/burn/wallet, chargeback em R$, bloqueio hard por saldo — fora do núcleo"). É natural, ao implementar "saldo" e "consumo", adicionar uma checagem `if (saldo - custo < 0) throw` "para não deixar negativo" — isso transforma showback em chargeback de fato e quebra o requisito de negócio (produto é de visibilidade, não de controle de acesso).

**Why it happens:**
Toda modelagem de "saldo" tende a puxar para a intuição de conta bancária (não pode ficar negativo). O AI-SPEC e PROJECT.md já avisam isso, mas a UI de "criar demanda" vai pressionar por feedback imediato de saldo insuficiente, e o caminho mais curto no código é bloquear.

**Consequences:**
- Analista não consegue registrar uma demanda real porque o saldo do mês já zerou — o produto vira controle de acesso não solicitado.
- Cliente enterprise percebe o módulo como “trava” em vez de “dashboard”, contradizendo o pitch comercial do TokenLab (showback).

**How to avoid:**
1. Toda operação de escrita no ledger é **permitida incondicionalmente**; overdraft é só um estado exibível (`saldo < 0` → badge vermelho / alerta, nunca um `throw`/400.
2. Se houver necessidade de "confirmação" de demanda alta, é um **soft warning** de UI (toast "saldo ficará negativo"), nunca um guard de API.
3. Escrever teste Vitest explícito: registrar demanda que deixa saldo negativo deve retornar 200/201, não 4xx.

**Warning signs:**
- Qualquer `if (saldo < custo)` seguido de erro/400 no caminho de escrita do ledger.
- Copy de UI com "bloqueado" ou "sem saldo disponível" impedindo ação.

**Phase to address:** **Módulo Tokens — Ledger & Backlog**.

---

### Pitfall 6: Feature flag do módulo Tokens vaza pelo JOIN da API de catálogo/classify

**What goes wrong:**
AI-SPEC §4.8 já define a fronteira certa (catálogo nunca faz JOIN com tabelas de ledger), mas o ponto de falha real é a **API de classify e o form** — se `POST /api/catalog/classify` ou `GET /api/catalog/services` incluir `custo_tokens`/saldo relacionado sem checar a flag, desligar o módulo por cliente não esconde nada; o campo continua vazando no payload JSON mesmo que a UI não renderize (qualquer devtools do analista vê `custo_tokens: 40` de um cliente sem contrato de Tokens).

**Why it happens:**
"Esconder no front" é o caminho mais rápido; esquecendo que a flag precisa ser aplicada **na resposta da API**, não só na renderização React — e que a coluna `custo_tokens` é `nullable` e sempre existe no schema (por design do AI-SPEC), então "esconder" exige filtro explícito de serialização.

**Consequences:**
- Cliente sem módulo Tokens contratado vê preço/custo interno de capacidade via network tab — problema comercial/contratual, não só de UX.
- QA testa só a tela e aprova; API guard nunca é coberto.

**How to avoid:**
1. Checagem de flag no **route handler** (server-side), não no componente: omitir/`null` o campo `custo_tokens` (e qualquer rota de ledger) na serialização quando módulo OFF, igual ao contrato já descrito no AI-SPEC (`custo_tokens: number | null; // null/omit if Tokens module OFF`).
2. Rotas de Tokens (`/api/tokens/*`) retornam 404/403 explícito quando a flag está OFF — nunca 200 com dado vazio (para não sugerir que o recurso existe).
3. Teste de contrato: com flag OFF, snapshot do payload de `GET /api/catalog/services/:id` não contém `custo_tokens` com valor numérico.

**Warning signs:**
- `custo_tokens` presente na resposta JSON com flag OFF, mesmo que a UI não use o campo.
- Guard de flag só existe em `if (flag) return <Component />` no React.

**Phase to address:** **Módulo Tokens — Feature Flag** (fase que declara a flag deve incluir teste de vazamento de payload antes de considerar "isolado").

---

### Pitfall 7: Flag "por cliente" modelada como toggle multi-tenant quando o deploy é single-tenant

**What goes wrong:**
Orchestra é single-tenant por ambiente (`ORG_ID` fixo por deploy — `getOrganizationId()` lê de env e cacheia). "Habilitável por cliente" no vocabulário do produto significa **por deployment**, não por linha em uma tabela `organizations` compartilhada por múltiplos clientes. Um dev que não conhece essa arquitetura pode desenhar uma tabela `organization_features` com toggle em runtime via admin UI — construindo infraestrutura multi-tenant (que o projeto explicitamente não tem: "Multi-tenant row-level — continua single-tenant `ORG_ID`") só para resolver um requisito que é, na real, uma variável de ambiente por instalação.

**Why it happens:**
"Feature flag" sugere reflexivamente um painel admin com toggle em runtime; o padrão já existente no repo para isso (`isMiroFeatureEnabled()` em `src/lib/miro/feature.ts`) é uma constante de código/env, não uma tabela — fácil de não notar porque é um arquivo pequeno e isolado.

**Consequences:**
- Esforço desperdiçado construindo CRUD de flags multi-org que nunca vai ter mais de 1 org por deploy.
- Superfície de ataque nova (admin UI de flags) sem necessidade real.
- Se um dia o produto for multi-tenant de verdade, essa flag terá sido feita do jeito errado mesmo assim (linha por org, sem isolamento de dados real).

**How to avoid:**
1. Seguir o precedente do repo: `TOKENS_MODULE_ENABLED` como env var lida por um helper `isTokensModuleEnabled()` (mesmo padrão de `isMiroFeatureEnabled()`), não uma tabela.
2. Se o produto **realmente** precisar de toggle sem redeploy (ex.: trial), documentar essa decisão explicitamente como desvio do padrão single-tenant — não assumir por padrão.
3. Nomear a decisão no `PROJECT.md`/Key Decisions assim que a fase for planejada, para não reabrir a discussão a cada PR.

**Warning signs:**
- Migration criando `organizations.features JSONB` ou tabela `feature_flags` com FK para org.
- Admin UI para "ativar módulo" quando só existe uma org no banco.

**Phase to address:** **Módulo Tokens — Feature Flag** (decisão de arquitetura antes de qualquer schema; bloqueante para as demais subtarefas da fase).

---

### Pitfall 8: Drift de canal dual — form e chatbot lendo fontes diferentes do catálogo

**What goes wrong:**
AI-SPEC já nomeia isso como pitfall #3 ("Dual write drift"), mas o risco brownfield concreto é **como isso entra sem querer**: se a tela `/catalog` (form UI) for construída direto contra `catalog-queries.ts` (padrão atual do domínio existente) enquanto o motor de classify é construído contra um novo `catalog-retrieval-queries.ts` que denormaliza para JSON (cache, view materializada, ou payload pré-computado "para performance da IA"), os dois canais divergem no primeiro UPDATE que não invalida o cache do segundo.

**Why it happens:**
Otimização prematura: "a IA precisa ser rápida, vou pré-computar" é uma decisão local que ignora o contrato de fonte única do AI-SPEC (§4.4 já define que ambos os canais leem as mesmas tabelas; embeddings são derivados, nunca a *sole copy* de um campo).

**How to avoid:**
1. `GET /api/catalog/services` (form) e `POST /api/catalog/classify` (chat) devem literalmente compartilhar a mesma query base de leitura do serviço (mesmo helper de `catalog-queries`/`catalog-retrieval-queries`), diferindo só no filtro (lista vs shortlist).
2. Proibir qualquer view materializada ou cache HTTP do catálogo sem invalidação por `updated_at`/`content_hash` amarrada ao write path — igual ao que o AI-SPEC já define para o cache opcional.
3. Testes de contrato "dual-channel parity" (já listado como dimensão de eval no AI-SPEC §5) — implementar cedo, não deixar para fase de eval "depois".

**Warning signs:**
- Duas funções `getService`/`getServiceForClassify` com SQL diferente.
- Campo `descricao` editado no form não aparece na próxima classificação sem refresh manual do índice.

**Phase to address:** **AI Retrieval — pgvector + FTS + Classify**.

---

### Pitfall 9: Dashboards/analytics misturam pipeline (backlog) com capacidade reservada/consumida

**What goes wrong:**
Um dashboard "de dados" que soma tudo que passou por `catalog_services`/demandas sem distinguir estado (pedido no backlog vs reservado vs efetivamente consumido/ledger) produz KPIs enganosos: "consumo do mês" pode incluir demandas ainda em triagem, ou "cobertura do catálogo" pode contar serviços nunca usados como "ativos" e usados 1x como "críticos" sem peso.

**Why it happens:**
`recharts` + agregação SQL rápida é o caminho de menor esforço para "mostrar um gráfico"; sem uma camada de definição de métrica (o que é "consumo" oficialmente) cada dashboard reinventa a soma — o mesmo padrão de risco já visto em v2.9 (Pitfall 2 do PITFALLS anterior: "misturar PA/FTE da entrevista com PA/FTE do grafo").

**Consequences:**
- Cliente enterprise recebe relatório com número que não bate com o ledger interno do time.
- Analistas perdem confiança no módulo de analytics inteiro por um KPI mal definido.

**How to avoid:**
1. Definir e documentar (uma vez, em `.cursor/docs/`) três namespaces de métrica distintos, do mesmo jeito que v2.9 separou `interview_*` de `graph_*`: **`backlog_*`** (demandas por status), **`reserved_*`** (comprometido, se existir estado de reserva), **`consumed_*`** (só ledger append-only confirmado).
2. Todo componente de dashboard declara explicitamente de qual namespace está lendo (label na UI: "Backlog" vs "Consumido"), nunca um número "Uso" ambíguo.
3. Query de analytics nunca faz `SUM` cru sobre uma tabela que mistura estados sem `WHERE status = ...` explícito e testado.

**Warning signs:**
- Gráfico de "consumo" que soma linhas de uma tabela `demands` sem filtro de status.
- Dois dashboards mostrando números diferentes para "o mesmo" KPI porque um filtra e o outro não.

**Phase to address:** **Analytics & Dashboards** (última fase do milestone — depende do ledger/backlog já ter estados bem definidos nas fases anteriores).

---

### Pitfall 10: Extensão `pgvector`/`pg_trgm` não instalada no pipeline de deploy self-hosted

**What goes wrong:**
O AI-SPEC assume `CREATE EXTENSION IF NOT EXISTS vector` / `pg_trgm` como passo de migration, mas o Orchestra roda em PostgreSQL self-hosted via Easypanel com `scripts/migrate.mjs` executado no startup do container. Se a imagem Postgres usada não tiver a extensão `pgvector` compilada/disponível (não é built-in do Postgres vanilla), ou se o usuário de conexão da app não tiver privilégio `CREATE EXTENSION` (comum em setups gerenciados com usuário de app restrito), a migration falha em produção — e falha exatamente na primeira fase de IA do milestone, depois do catálogo básico já estar em uso.

**Why it happens:**
Localmente, quem já tem Postgres com pgvector instalado (ou usa uma imagem que já inclui) não percebe que o ambiente PRD/HML do Easypanel pode ser uma imagem Postgres genérica sem a extensão.

**Consequences:**
- Deploy trava em produção só na fase de embeddings, depois de catálogo/CRUD já terem sido validados — falso senso de "está tudo pronto".
- Rollback de migration em produção sob pressão, sem plano B testado.

**How to avoid:**
1. Validar cedo (spike, não na véspera do deploy) se a imagem Postgres do Easypanel/produção suporta `CREATE EXTENSION vector` com o usuário atual; documentar decisão em `.cursor/docs/lib/db/`.
2. Migration idempotente com mensagem de erro clara se a extensão não existir (`CREATE EXTENSION IF NOT EXISTS vector` falha explicitamente, não silenciosamente ignorada).
3. Ter fallback documentado: se pgvector não puder ser instalado no ambiente do cliente (multi-cliente futuro), catálogo básico (sem AI retrieval) continua funcional — reforça o requisito human-first já dado ("catálogo funciona com IA off").

**Warning signs:**
- Migration de embeddings nunca testada contra a imagem Postgres real de HML/PRD, só contra Postgres local do dev.
- Nenhuma checagem de privilégio de usuário de banco antes do milestone.

**Phase to address:** **AI Retrieval — pgvector + FTS + Classify** (spike de infraestrutura antes do planning da fase, não durante execução).

---

### Pitfall 11: Escrita de embedding síncrona no request de CRUD quebra o requisito human-first

**What goes wrong:**
AI-SPEC §4.6 recomenda embed síncrono "for MVP" dentro do próprio request de escrita. Se essa chamada a OpenAI não estiver isolada em `try/catch` separado do `UPDATE`/`INSERT` principal, uma falha ou lentidão da API OpenAI (rate limit, outage, timeout) faz o `PATCH /api/catalog/services/:id` **inteiro** falhar — mesmo que o dado já tenha sido persistido no Postgres. Isso viola diretamente o requisito "catálogo funciona com IA off"/"CRUD e fluxograma funcionam com IA off" já travado como constraint do produto.

**Why it happens:**
O padrão de código mais simples é sequencial: `await pool.query(UPDATE); await embed(); return NextResponse.json(...)` — sem separar commit do dado canônico da tarefa derivada.

**How to avoid:**
1. Sempre: commit do `catalog_services` primeiro; embed em bloco `try/catch` separado que só loga erro (`console.error("[catalog-embed]", err)`) e marca `embedding_status: "error"` — nunca propaga exceção para a resposta HTTP do CRUD.
2. Endpoint de classify já lida com ausência de embedding (shortlist lexical continua funcionando via `tsvector`/`pg_trgm` mesmo sem vetor) — não é preciso bloquear a UI, só degradar a qualidade do retrieval até o reprocessamento.
3. Teste Vitest: mock de falha do OpenAI no embed → resposta do PATCH de catálogo ainda é 200.

**Warning signs:**
- `PATCH` de serviço retorna 500 quando só a chamada OpenAI falhou.
- Nenhuma coluna/estado tipo `embedding_status` para saber que um serviço está "pendente de indexação".

**Phase to address:** **AI Retrieval — pgvector + FTS + Classify**.

---

## Moderate Pitfalls

### Pitfall 12: `requireAuth`/RBAC das novas rotas esquecido no `guard-coverage.test.ts`

**What goes wrong:**
O projeto já tem um teste de cobertura de guard (`src/app/api/guard-coverage.test.ts`) que garante que toda rota protegida chama `requireAuth`. Novas rotas (`/api/catalog/services`, `/api/catalog/classify`, `/api/tokens/*`) precisam entrar nesse allowlist/coverage — é fácil esquecer, especialmente para a rota de classify que pode parecer "pública" por ser usada por um bot/agente.

**Why it happens:**
Rotas novas de domínios novos (catálogo de serviços, tokens) não herdam automaticamente a checagem — é responsabilidade explícita de cada handler.

**How to avoid:**
Adicionar cada rota nova ao teste de cobertura na mesma PR que a cria; decidir explicitamente o papel exigido (`admin`/`analista`, e se um "bot role" futuro existirá) antes de escrever o handler.

**Phase to address:** Todas as fases que criam rotas novas (cross-cutting) — gate de PR, não fase isolada.

---

### Pitfall 13: Dashboard client-side importando `pool` ou bypassando `assertProcessAccess`

**What goes wrong:**
Analytics agregando dados de múltiplos processos/áreas é tentador de construir com um endpoint "agregador" único que faz `pool.query` com joins amplos e ignora o controle de acesso por processo já existente (`assertProcessAccess`), ou peça client-side tenta importar `pool` diretamente "só para o gráfico".

**How to avoid:**
Toda query de analytics passa por `src/lib/db/*-queries.ts` novo (ex.: `analytics-queries.ts`) chamado de uma API route com `requireAuth`; nunca `pool` no bundle client (regra já travada no projeto).

**Phase to address:** **Analytics & Dashboards**.

---

### Pitfall 14: Migration só em `db/migrations/` **ou** só em `supabase/migrations/`, nunca nos dois

**What goes wrong:**
O projeto mantém `db/migrations/` como canônico e `supabase/migrations/` como espelho legado. Uma migration nova de catálogo de serviços/tokens criada só em um dos dois locais gera drift entre ambientes que usam scripts diferentes para bootstrap.

**How to avoid:**
Checklist de PR de schema: toda migration nova em `db/migrations/` tem espelho (ou nota explícita de "não espelhar, motivo X") em `supabase/migrations/`.

**Phase to address:** **Catálogo de Serviços — Schema & CRUD** (primeira fase que toca migrations no milestone; travar o hábito cedo).

---

### Pitfall 15: `frases_gatilho`/`perguntas_qualificacao` tratados como texto livre sem revisão de PII/qualidade

**What goes wrong:**
Campos de array de texto livre preenchidos por analistas podem acumular nomes de clientes/PII em exemplos de gatilho, que depois são embedados e indexados — indo contra a diretriz do próprio AI-SPEC (§4.9: "PII beyond what is already in service description").

**How to avoid:**
Copy de ajuda no form deixando claro que gatilhos são frases genéricas de intenção, não transcrições literais de tickets reais; revisão leve na primeira carga de dados do catálogo real da Foursys.

**Phase to address:** **Catálogo de Serviços — Schema & CRUD** (copy/UX) + **AI Retrieval** (validação antes do primeiro embed em massa).

---

## Minor Pitfalls

### Pitfall 16: Ordem alfabética/label de `tipo_servico`/`complexidade` divergindo entre form e badge de card

`complexidade_label` é denormalizado (AI-SPEC §4.2) — se o form salvar um `complexidade` (`P`/`M`/`G`) sem recalcular o label em toda edição, badges antigos mostram texto desatualizado após uma futura renomeação de label. **Prevention:** gerar `complexidade_label` sempre no servidor a partir de um mapa único, nunca aceitar o label vindo do client.

### Pitfall 17: `top_k`/`mode` do classify sem default seguro em chamadas diretas de teste/QA

Endpoint aceita `mode: "auto"|"lexical"|"semantic"|"hybrid"` — QA testando só `hybrid` nunca pega regressão em `lexical`/`semantic` isolados. **Prevention:** fixture de eval (AI-SPEC §5) cobre os 4 modos, não só o default.

### Pitfall 18: Placeholder de "governança do agente" (fase futura) confundido com escopo atual

PROJECT.md já marca isso como "outro produto / só placeholder" — risco de alguém antecipar tabelas de auditoria de consulta do agente dentro deste milestone "porque já estava fazendo IA de qualquer jeito". **Prevention:** não criar nenhuma tabela/rota para esse escopo até uma fase própria ser explicitamente aberta.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|-----------------|-----------------|
| Embed síncrono no request de CRUD (sem fila) | Menos infraestrutura, MVP rápido | Latência de escrita acoplada a uptime da OpenAI se não isolado em try/catch | Aceitável apenas com falha isolada (Pitfall 11); nunca sem isso |
| `custo_tokens` sempre presente no schema, oculto só na serialização | Sem migração dupla ao ligar/desligar módulo | Exige disciplina de todo endpoint novo lembrar de filtrar | Aceitável — é a recomendação do AI-SPEC; documentar o contrato de omissão |
| Golden baseline de catálogo sintético (sem dados reais Foursys) para CI | CI verde sem depender de curadoria humana | Eval de classify não reflete vocabulário real até curadoria | Aceitável só até a primeira curadoria ORG, com débito documentado (mesmo padrão já usado no golden Account Plan v2.2) |
| Uma fase só de "flag" sem admin UI (env var) | Evita construir painel multi-tenant inútil | Trocar o flag exige redeploy, não é self-service | Aceitável dado o modelo single-tenant atual; revisitar só se multi-org por deploy virar requisito real |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|-------------------|
| OpenAI Embeddings (`text-embedding-3-small`) | Re-embedar em todo `GET`/leitura | Só em `content_hash` diferente (write path), nunca em leitura |
| pgvector + `pg` pool | Não registrar `pgvector.registerTypes` no client do pool, causando erro de serialização do tipo `vector` | Registrar uma vez por client ao checkout do pool, como indicado no AI-SPEC §4b.2 |
| HNSW + filtros (`ativo`, `area_id`) | Aplicar filtro pós-ANN sem índice parcial e sem ajustar `ef_search`, perdendo recall | Índice parcial `WHERE ativo`, ou `ORDER BY embedding <=>` exato até o catálogo crescer (AI-SPEC pitfall #1) |
| Easypanel / Postgres self-hosted | Assumir que `CREATE EXTENSION vector` sempre funciona em produção | Validar privilégio + disponibilidade da extensão antes do planning da fase de IA (Pitfall 10) |
| `db/migrations` vs `supabase/migrations` | Migration só em um dos dois | Espelhar sempre, ou documentar exceção (Pitfall 14) |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|-----------------|
| Stuffing catálogo completo no prompt do classify | Custo/latência cresce linear com N serviços | Sempre shortlist hybrid top-k (AI-SPEC pitfall #5) | Já ruim a partir de ~30 serviços ativos |
| `SUM`/agregação de analytics sem índice por `status`/`organization_id`/data | Dashboard lento conforme histórico de demandas cresce | Índices parciais por status + `created_at`; materializar KPIs pesados só se necessário | Perceptível na casa de milhares de linhas de ledger/demanda |
| Re-embed em toda leitura por engano | Custo OpenAI dispara sem motivo aparente | Gate por `content_hash` (já no AI-SPEC) — nunca embed em `GET` | Imediato, mas silencioso até a fatura da API |
| ANN sem índice parcial em catálogo pequeno que cresce | Recall cai conforme entram itens inativos/novas áreas | Índice `hnsw ... WHERE chunk_kind = 'primary'` desde o início, mesmo que redundante no MVP | Dezenas → centenas de serviços por org |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| `custo_tokens`/dados de ledger vazando via API com flag OFF | Exposição de informação comercial sensível para cliente sem contrato do módulo | Filtro de serialização no server, não só na UI (Pitfall 6) |
| Rota de classify sem `requireAuth` por ser "para o bot" | Qualquer request não autenticado classifica/lê catálogo interno | Toda rota nova entra no `guard-coverage.test.ts`; papel explícito mesmo para uso futuro por agente (Pitfall 12) |
| Log de payload completo do classify (`console.error`) incluindo `utterance` com PII | PII em logs de produção | Logar hash da utterance + IDs, nunca o texto completo (já recomendado no AI-SPEC §4b.1) |
| Endpoint de ledger aceitando `organization_id` do body em vez de `getOrganizationId()` | Escrita cross-tenant se algum dia houver múltiplas orgs no mesmo banco | Sempre derivar org do contexto de sessão/env, nunca confiar em campo de input |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-------------------|
| Mensagem de erro "saldo insuficiente" em fluxo showback | Analista acha que está bloqueado quando não deveria estar (Pitfall 5) | Copy neutra: "saldo ficará negativo — showback, não bloqueio" |
| Badge "consumo" sem indicar se é backlog ou ledger confirmado | Confiança quebrada no dashboard (Pitfall 9) | Label explícito por namespace de métrica |
| Formulário de catálogo exigindo `custo_tokens` mesmo com módulo Tokens OFF | Analista de cliente sem o módulo preenche campo que nunca vê resultado | Campo só aparece/é obrigatório quando flag ON |
| Clarificação do classify repetindo a mesma pergunta em loop se `needs_clarification` sempre true | Usuário do form/chat travado sem saída manual | Sempre oferecer fallback explícito para o formulário humano após 1 clarificação sem resolução |

## "Looks Done But Isn't" Checklist

- [ ] **CRUD de catálogo de serviços:** parece completo com `POST`/`GET`/`PATCH` — verificar se soft-delete remove embedding no mesmo request (não só marca `ativo=false`)
- [ ] **Classify funcionando em demo:** parece pronto com 5–10 serviços de teste — verificar comportamento com catálogo vazio, com >30 serviços, e com OpenAI indisponível (deve degradar para lexical/form, não 500)
- [ ] **Feature flag do módulo Tokens:** parece "escondido" porque a tela não aparece — verificar payload de rede (`custo_tokens`, rotas `/api/tokens/*`) com flag OFF
- [ ] **Dashboard de analytics com gráfico bonito:** parece confiável — verificar se o número reconcilia manualmente contra uma query SQL direta por status antes de confiar no card
- [ ] **Migration de pgvector aplicada localmente:** parece ok no dev — verificar se roda limpo contra a imagem/privilégios reais de HML/PRD antes de considerar a fase fechada
- [ ] **Reuso de `catalog_areas`:** parece certo porque referencia o FK — verificar se nenhuma tela nova reintroduziu um dropdown/lista paralela de "áreas" hardcoded

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|----------------|-----------------|
| Ledger contaminado por reclassificações de backlog (Pitfall 1) | HIGH | Congelar escrita, reconstruir ledger só a partir de demandas em estado terminal via script de migração de dados, arquivar linhas inválidas (não deletar — auditoria) |
| Embeddings órfãos de itens soft-deleted (Pitfall 4 / AI-SPEC #2) | LOW | Job de reconciliação: `DELETE FROM catalog_service_embeddings WHERE service_id IN (SELECT id FROM catalog_services WHERE NOT ativo)` |
| Vazamento de `custo_tokens` com flag OFF já em produção (Pitfall 6) | MEDIUM | Patch imediato de serialização + auditoria de logs de acesso para saber quem já viu o campo; comunicar ao cliente se contratual |
| Dashboard com KPI errado já divulgado (Pitfall 9) | MEDIUM | Republicar com namespace correto + nota de correção; adicionar teste de regressão do número específico que estava errado |
| Migration de pgvector falhando em PRD (Pitfall 10) | MEDIUM | Rollback do módulo de IA (catálogo básico continua funcional — human-first já garante isso); aplicar extensão manualmente via acesso privilegiado fora do pipeline automático |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|-------------------|---------------|
| 1. Backlog escrevendo no ledger | Módulo Tokens — Ledger & Backlog | Teste: reclassificar demanda `pending` não gera `ledger_entries`; só estado terminal gera |
| 2. Colisão de nomenclatura "token" | Catálogo de Serviços — Schema & CRUD | Grep de `Token` sem prefixo em `src/lib/tokens/`; doc de glossário linkada |
| 3. Docs desatualizados "Catálogo fora de escopo" | Catálogo de Serviços — Schema & CRUD | Grep de menções antigas antes do primeiro CRUD; PROJECT.md/docs revisados na mesma PR |
| 4. Soft-delete inconsistente | Catálogo de Serviços — Schema & CRUD | Vitest: soft-delete remove embedding; hard-delete de área/sistema bloqueado com dependentes |
| 5. Overdraft bloqueando | Módulo Tokens — Ledger & Backlog | Teste: escrita que deixa saldo negativo retorna 200/201 |
| 6. Flag vaza no payload | Módulo Tokens — Feature Flag | Snapshot de payload sem `custo_tokens` com flag OFF |
| 7. Flag multi-tenant desnecessária | Módulo Tokens — Feature Flag | Decisão registrada em Key Decisions; implementação via env var, não tabela |
| 8. Drift dual-channel | AI Retrieval — pgvector + FTS + Classify | Teste de paridade: form GET === classify service DTO para o mesmo id |
| 9. Analytics misturando estados | Analytics & Dashboards | Todo card/gráfico rotulado por namespace (`backlog_*`/`reserved_*`/`consumed_*`) |
| 10. Extensão pgvector não disponível em PRD | AI Retrieval — pgvector + FTS + Classify | Spike de infraestrutura antes do plan da fase; migration testada contra ambiente real |
| 11. Embed síncrono quebrando CRUD | AI Retrieval — pgvector + FTS + Classify | Teste: falha mockada do OpenAI não derruba o PATCH de catálogo |
| 12. Guard coverage esquecido | Cross-cutting (toda fase com rota nova) | `guard-coverage.test.ts` atualizado na mesma PR |
| 14. Migration só em um diretório | Catálogo de Serviços — Schema & CRUD | Checklist de PR de schema |

## Sources

- Codebase: `src/lib/db/catalog-queries.ts`, `src/lib/org/context.ts`, `src/lib/miro/feature.ts`, `db/migrations/016_organizations.sql`, `db/migrations/017_catalog_*.sql`, `db/migrations/011_miro_oauth.sql`
- `.planning/PROJECT.md` (v3.0 milestone, Key Decisions, Out of Scope) — 2026-07-20
- `.planning/research/v3.0-catalog-ai-storage/AI-SPEC.md` (pitfalls §"Pitfalls (specific)", §4.6, §4.8, §4.9) — 2026-07-20
- `.planning/research/PITFALLS.md` (v2.9, superseded) — padrão de namespaces de métrica (`interview_*` vs `graph_*`) reaplicado aqui como `backlog_*`/`reserved_*`/`consumed_*`
- [pgvector README — filtering, HNSW, hybrid search](https://github.com/pgvector/pgvector) (HIGH)
- Milestone context / TokenLab domain source: `material-produto-catalogo-tokens-demandas.md` (citado em `.planning/MILESTONES.md`; conteúdo não encontrado no repo — riscos de backlog/ledger/overdraft inferidos a partir da descrição do milestone, confiança MEDIUM nesses pontos específicos até o material original ser localizado/anexado)

---
*Pitfalls research for: Orchestra v3.0 — Catálogo de Serviços, AI Retrieval e Analytics*
*Researched: 2026-07-20*
