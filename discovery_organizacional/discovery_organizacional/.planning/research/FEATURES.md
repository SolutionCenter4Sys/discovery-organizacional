# Feature Research — v3.0 Catálogo de Serviços + Módulo Tokens + Analytics

**Domain:** Catálogo de serviços B2B interno (ITSM-like) + módulo opcional de governança de capacidade (tokens = horas de capacidade) + dashboards analíticos
**Project:** Orchestra — Discovery Organizacional — Milestone v3.0
**Researched:** 2026-07-20
**Confidence:** MEDIUM-HIGH (padrões de mercado verificados via pesquisa — ServiceNow/Freshservice/InvGate para catálogo dual-channel; Serviceware/CostPerform/Google FinOps para showback/chargeback — cruzados com contexto de domínio TokenLab fornecido pelo usuário; codebase local não pôde ser auditado nesta sessão — ver Gaps)

---

## Contexto: o que já existe (não listar como table stakes novos)

| Feature já construída | Onde vive (conforme regras do projeto) | Relevância para v3.0 |
|---|---|---|
| Editor de fluxograma AS-IS (React Flow + Mermaid) | `src/components/processes/flowchart/` | Processo já é nó central; serviços do catálogo se ligam a processos, não ao fluxograma diretamente |
| Campaigns (área) → Processes | `src/lib/db/queries.ts` | Hierarquia de domínio que o catálogo de serviços deve respeitar (área ≈ `catalog_areas`) |
| Catálogo: áreas, sistemas, responsáveis | `src/lib/db/catalog-queries.ts`, `/catalog` | **Base direta** do v3.0 — `catalog_services` é uma nova entidade irmã, não um novo módulo isolado |
| Scoring / entrevista de potencial | `src/lib/scoring-engine.ts` | Padrão de cálculo determinístico a reaproveitar para saldo/consumo de tokens |
| Miro (import) | `src/lib/miro/` | Sem relação direta com v3.0 |
| Export XLSX multi-aba | `src/lib/export-xlsx/` | Padrão a reaproveitar para exportação de dashboards de tokens/analytics |

**Problema central do milestone:** hoje o catálogo (`catalog_areas`, `catalog_systems`, `catalog_responsibles`) descreve **quem e onde**, mas não **o quê** (o serviço prestado) nem **quanto custa em capacidade**. Sem `catalog_services`, não há como um analista registrar "este processo consome o serviço X, que custa Y horas de capacidade da área Z" — que é o objetivo declarado do TokenLab. Este milestone fecha essa lacuna com uma extensão do catálogo (sempre ativa) mais um módulo de capacidade desacoplável (opt-in).

---

## Feature Landscape

### A. Catálogo de Serviços — sempre ativo (extensão do catálogo existente)

Esta camada **nunca pode depender do módulo Tokens estar ligado**. É a fundação; Tokens é anexo.

#### Table Stakes

| Feature | Por que é esperada | Complexidade | Notas de implementação |
|---|---|---|---|
| **CRUD de serviços por área** (CAT-01) | Todo catálogo de serviço interno (ServiceNow, Freshservice, InvGate) tem CRUD de item de catálogo como base; sem isso não há catálogo | MEDIUM | Nova tabela `catalog_services` com `catalog_area_id` FK (mesmo padrão de `catalog_systems`/`catalog_responsibles`); escopo por `organization_id` via `getOrganizationId()` |
| **Campos ricos TokenLab E2** (CAT-02) — `tipo_servico`, `entregavel`, `complexidade`, `frases_gatilho`, `perguntas_qualificacao` | Sem esses campos o serviço é só um nome — não dá para classificar demanda nem alimentar o chatbot | MEDIUM | `frases_gatilho` e `perguntas_qualificacao` como `text[]`/`jsonb`; `complexidade` como union type string literal (`"baixa" \| "media" \| "alta"`), não enum SQL, conforme convenção do projeto |
| **`custo_tokens` NULLABLE** (CAT-03) | Serviço deve existir e ser útil (busca, vínculo a processo, chatbot) mesmo sem custo de capacidade atribuído — nem toda organização quer medir capacidade | LOW | Coluna `custo_tokens INTEGER NULL`; toda leitura/exibição trata `null` como "não mensurado", nunca como zero |
| **Vínculo N:N serviço ↔ sistemas** (CAT-04) | Um serviço frequentemente é executado em mais de um sistema (ex.: "Conciliação fiscal" toca ERP + planilha); catálogo de sistemas já existe e não pode ficar solto | MEDIUM | Tabela de junção `catalog_service_systems (service_id, system_id)`; mesma forma que outros vínculos N:N do domínio |
| **Vínculo N:N serviço ↔ processos** (CAT-05) | Rastreabilidade: um processo mapeado pode consumir múltiplos serviços, e um serviço pode ser consumido por múltiplos processos | MEDIUM | Tabela `catalog_service_processes (service_id, process_id)`; base para os dashboards de consumo por serviço (seção C) |
| **Listagem/busca/filtro de serviços** (CAT-06) | Sem busca por área, sistema, tipo, o catálogo não escala além de uma dúzia de itens | LOW-MEDIUM | Reaproveitar padrão de filtro já usado em `/catalog`; adicionar filtro por `tipo_servico` e `complexidade` |
| **Escopo single-tenant via `organization_id`** (CAT-07) | Todo dado de catálogo já é escopado por organização; serviço não pode ser exceção | LOW | `getOrganizationId()` de `src/lib/org/context.ts` injetado em toda query nova, igual ao padrão de `catalog-queries.ts` |

#### Differentiators

| Feature | Valor | Complexidade | Notas |
|---|---|---|---|
| **Dual-channel: formulário + chatbot NL sobre a mesma fonte de verdade** (CAT-08) | Padrão consolidado em ServiceNow Virtual Agent, Freshservice Freddy AI e InvGate VSA: o mesmo catálogo atende portal estruturado e conversa em linguagem natural — analista cadastra uma vez, usuário final acessa por dois canais sem duplicar dado (MEDIUM confidence, verificado em 3 fornecedores) | HIGH | Chatbot usa `frases_gatilho` + `perguntas_qualificacao` como base de classificação de intenção; roteia para o mesmo registro que o formulário edita; nenhuma tabela paralela de "intents" — o catálogo *é* a base de conhecimento |
| **Classificação assistida por IA a partir de linguagem livre** (CAT-09) | Reduz a necessidade de o usuário final saber o nome exato do serviço; a IA mapeia texto livre → `catalog_services` mais provável usando `frases_gatilho` | HIGH | Reaproveitar padrão `callJsonAgent<T>` já usado no pipeline de fluxograma; top-N candidatos com confiança, não decisão cega — analista confirma antes de vincular a um processo |
| **Auditoria de alteração de serviço** (CAT-10) | Mudança de `custo_tokens` ou `complexidade` afeta capacidade de área inteira; precisa ser rastreável (quem mudou, quando, valor anterior) | MEDIUM | Tabela `catalog_service_history` ou reaproveitar padrão de versionamento já usado em `process_flowcharts` (append + campo `superseded`) |

#### Anti-Features

| Feature | Por que é pedida | Por que é problemática | Alternativa |
|---|---|---|---|
| **Workflow de aprovação multi-nível para publicar serviço** | "Parece profissional, como um catálogo enterprise de verdade" | Audiência V1 é a própria equipe ORG da Foursys — poucos analistas, sem hierarquia de aprovação a modelar; BPM completo é overengineering que trava o cadastro inicial do catálogo | CRUD direto com auditoria simples (CAT-10); aprovação formal fica para quando houver múltiplos publishers concorrentes |
| **Precificação dinâmica de `custo_tokens` via IA** | "A IA já calcula score de potencial, por que não calcular custo de tokens também?" | Pesquisa de mercado (showback/chargeback) é explícita: **construa confiança com dados manuais estáveis antes de automatizar** — custo calculado errado quebra a credibilidade do módulo Tokens inteiro antes dele nascer | `custo_tokens` é input manual do analista no cadastro; automação fica para uma fase futura, após ciclos de showback validados |
| **Canal WhatsApp para o chatbot** | Fornecedores de mercado (ServiceNow, InvGate, EbbotGPT) oferecem WhatsApp como canal padrão | Fora de escopo explícito do material de domínio (TokenLab); introduz superfície de integração externa (número, aprovação Meta, custos) sem necessidade validada para o V1 interno Foursys | Canal web (chat já existente no produto) + formulário; WhatsApp fica registrado como "Defer" explícito, não anti-feature permanente |

---

### B. Módulo Tokens — opcional, feature flag OFF por padrão

**Regra arquitetural inegociável:** com a flag OFF, o Catálogo de Serviços (seção A) deve funcionar 100% — CRUD, vínculos, busca, chatbot. Nenhuma query do catálogo pode fazer `JOIN` obrigatório com tabelas de tokens.

#### Table Stakes (quando a flag está ON)

| Feature | Por que é esperada | Complexidade | Notas de implementação |
|---|---|---|---|
| **Isolamento total via feature flag** (TOK-01) | Requisito explícito do usuário: "OFF não deve quebrar catálogo" — é a diferença entre módulo e acoplamento | MEDIUM | Flag por organização (`organization_settings.tokens_module_enabled` ou similar), checada na camada de API, nunca no componente de catálogo; UI de tokens em rotas próprias (`/tokens/*`), nunca injetada nas telas de catálogo quando OFF |
| **Capacidade/headcount por área e período** (TOK-02) | "Tokens = horas de capacidade" (definição do domínio) exige uma fonte de capacidade disponível por área antes de qualquer ledger fazer sentido | MEDIUM | Tabela `capacity_allocations (catalog_area_id, period, capacity_hours)`; período mensal é o grão mais comum em capacity planning de shared services |
| **Ledger de transações: reserva → débito → estorno** (TOK-03) | Padrão de contabilidade de capacidade: nenhum sistema de crédito/capacidade sério mistura "gastar" com "planejar gastar" — são estados distintos e auditáveis | HIGH | Tabela `token_ledger_entries (type: 'reserva' \| 'debito' \| 'estorno', amount, service_id, process_id, area_id, created_by, created_at)`; nunca UPDATE em linha existente — sempre INSERT de novo evento (append-only, mesmo padrão de versionamento do fluxograma) |
| **Criar demanda NÃO reserva; reserva ocorre em "priorizar"** (TOK-04) | Regra de negócio explícita do domínio (TokenLab) — sem essa separação, toda demanda criada consumiria capacidade antes de ser avaliada, distorcendo o saldo | MEDIUM | Máquina de estados da demanda: `criada → priorizada (reserva) → em execução (débito) → concluída/cancelada (estorno se aplicável)`; `catalog_service_processes` ganha campo de estado do vínculo, não a tabela de serviço |
| **Overdraft sinaliza, nunca bloqueia** (TOK-05) | Regra de negócio explícita do domínio; alinhado ao padrão de mercado de showback (visibilidade antes de controle financeiro rígido) | LOW-MEDIUM | Cálculo de saldo permite negativo; UI exibe alerta visual (cor/badge) quando `saldo < 0`, mas toda ação de reservar/debitar segue permitida — nenhum guard de API rejeita por saldo insuficiente |
| **Showback: saldo por área sem chargeback formal** (TOK-06) | Padrão de mercado consolidado (Serviceware, CostPerform, Google FinOps): comece com showback informacional, chargeback (custo formal a orçamento) é estágio posterior de maturidade — MEDIUM confidence, 5 fontes convergentes | MEDIUM | V3.0 entrega apenas visibilidade (dashboards da seção C); nenhuma integração com sistema financeiro/orçamentário — isso é explicitamente adiado |

#### Differentiators

| Feature | Valor | Complexidade | Notas |
|---|---|---|---|
| **Trilha de auditoria completa do ledger** (TOK-07) | Quando o saldo de uma área fica negativo, alguém vai perguntar "quem reservou o quê" — sem auditoria granular a resposta é reconstrução manual | MEDIUM | Cada linha do ledger já carrega `created_by`/`created_at`/`service_id`/`process_id` por design (não é feature separada, é propriedade do append-only do TOK-03) — mas a **UI** de consulta de trilha por área/serviço/período é o diferencial |
| **Projeção de saldo futuro considerando reservas pendentes** (TOK-08) | Analista de capacidade precisa saber não só o saldo atual, mas quanto já está comprometido em reservas que ainda não foram debitadas | MEDIUM-HIGH | Consulta agregada: `capacidade - (débitos consumados) - (reservas pendentes de débito)`; não é ledger novo, é uma view/cálculo sobre TOK-02/TOK-03 |
| **Chargeback opcional configurável por área (futuro)** | Organizações maduras eventualmente querem migrar de showback para chargeback seletivo por área — padrão "hybrid" confirmado no mercado (Serviceware) | HIGH | Não construir em v3.0; deixar o modelo de dados (ledger append-only + capacidade por área) compatível com essa evolução futura sem exigir migração de schema |

#### Anti-Features

| Feature | Por que é pedida | Por que é problemática | Alternativa |
|---|---|---|---|
| **Bloqueio automático de novas demandas quando saldo negativo** | "Se a área está sem capacidade, o sistema devia impedir mais trabalho" | Contradiz regra de domínio explícita ("overdraft nunca bloqueia"); bloqueio rígido sem processo de negociação humana gera atrito e contorno do sistema (analistas cadastram fora da ferramenta) | Sinalização visual forte (badge vermelho, alerta no dashboard) + fluxo de decisão humana; bloqueio é decisão de gestão, não de software |
| **Cálculo automático de `custo_tokens` sem revisão humana** | "A IA já estima score e complexidade, por que não estimar custo de tokens?" | Mesma lógica do anti-feature CAT: automação de custo antes de estabilizar o modelo manual quebra a credibilidade do showback antes dele existir | IA pode **sugerir** um valor a partir de `complexidade` + histórico de serviços similares, mas o analista sempre confirma antes de persistir |
| **Integração de billing real (chargeback para P&L)** | "Já que temos o ledger, por que não gerar fatura?" | Fora do escopo explícito do produto (constraint do PROJECT.md: "sem billing in-app"); chargeback formal exige política contábil, aprovação financeira e integração com ERP — nada disso está no domínio do Orchestra | Showback via dashboard é o teto de escopo deste módulo; chargeback fica registrado como possibilidade arquitetural futura, não feature |
| **Módulo Tokens habilitado por padrão para toda organização nova** | "Simplifica o onboarding — já vem tudo pronto" | Contradiz o requisito central de opt-in; organizações que só querem catálogo de serviços (sem capacity governance) ficariam com telas/menus de um módulo que não pedem | Flag OFF por padrão em toda organização nova; ativação é decisão explícita de configuração |

---

### C. Analytics / Dashboards

Depende de dados da seção A (sempre) e, quando disponível, da seção B (tokens). Dashboards de tokens só aparecem com o módulo ativo; dashboards de consumo por serviço/sistema funcionam mesmo sem tokens (contam vínculos, não capacidade).

#### Table Stakes

| Feature | Por que é esperada | Complexidade | Notas |
|---|---|---|---|
| **Dashboard de saldo por área** (ANL-01) — capacidade vs consumido, só com módulo Tokens ON | É o artefato central de todo modelo de showback: "quanto cada área tem e quanto já usou" | MEDIUM | Reaproveitar `recharts` (já na stack); consulta agregada sobre `capacity_allocations` + `token_ledger_entries` |
| **Consumo por serviço / sistema / responsável** (ANL-02) — funciona com ou sem módulo Tokens | Sem isso, `catalog_service_processes` e `catalog_service_systems` são só tabelas de junção sem valor visível ao gestor | MEDIUM | Quando Tokens OFF: conta ocorrências de vínculo; quando ON: soma `custo_tokens` consumido — mesma tela, dado condicional |
| **Trends temporais de consumo** (ANL-03) | Gestão de capacidade é inerentemente sobre tendência (crescendo? estável? sazonal?), não só foto do mês | MEDIUM | Série temporal sobre `token_ledger_entries.created_at` agrupada por período; `recharts` já cobre linha/área |

#### Differentiators

| Feature | Valor | Complexidade | Notas |
|---|---|---|---|
| **Heatmaps de demanda (área × tempo, ou serviço × área)** (ANL-04) | Identifica padrões de sobrecarga que uma tabela ou gráfico de linha simples não revela visualmente | MEDIUM-HIGH | `recharts` não tem heatmap nativo — avaliar componente customizado sobre SVG/grid ou lib adicional leve; escopo de "profundidade de data science" citado pelo usuário justifica o investimento |
| **Funis de conversão de demanda** (ANL-05) — criada → priorizada (reserva) → em execução (débito) → concluída/cancelada (estorno) | Mostra onde a demanda "trava" no funil de capacidade — direto ligado à máquina de estados do TOK-04 | MEDIUM | Funil é a visualização natural da máquina de estados já modelada no ledger; não exige dado novo, só agregação por estado |
| **Exportação de dashboards para XLSX** (ANL-06) | Gestores de área levam número para reunião fora da ferramenta; padrão já resolvido no produto para relatório executivo | LOW-MEDIUM | Reaproveitar `src/lib/export-xlsx/` — nova aba de export para dados de tokens/consumo, mesma lib (`exceljs`), sem nova dependência |

#### Anti-Features

| Feature | Por que é pedida | Por que é problemática | Alternativa |
|---|---|---|---|
| **Construtor de dashboard genérico (pivot table livre, arraste-e-solte)** | "Profundidade de data science" é citada como objetivo — parece que exige um BI configurável | BI genérico é um produto em si (Metabase, Looker); construir isso do zero para uma equipe interna pequena é custo alto para valor baixo — a "profundidade" pedida é sobre a qualidade das visualizações fixas (heatmap, funil), não sobre configurabilidade | Um conjunto pequeno e bem desenhado de dashboards fixos (saldo, consumo, heatmap, funil, trend) cobre o objetivo sem o custo de um motor de BI genérico |
| **Dashboards em tempo real (websocket/streaming)** | "Dados atualizados instantaneamente" parece mais profissional | Ledger de capacidade é analisado em cadência de gestão (diária/semanal), não em tempo real de segundos; complexidade de infraestrutura (websocket, invalidação de cache) não se paga para esse padrão de uso | Refresh no carregamento da página + botão de atualizar manual; caching simples do lado do servidor |

---

### D. Governança de Consultas de Agentes IA — placeholder futuro apenas

O usuário classificou esta área explicitamente como **placeholder para outro produto**. Não deve gerar nenhum REQ de implementação em v3.0.

| Feature | Status v3.0 | Nota |
|---|---|---|
| Painel administrativo de governança de agentes de IA (auditoria de queries, custos de LLM, políticas de uso) | **Fora de escopo — placeholder** | Se necessário, reservar apenas um item de menu/rota vazia ou nem isso; qualquer implementação real deve abrir um novo milestone dedicado, com PROJECT.md próprio — não misturar com Catálogo/Tokens |

**Anti-feature explícito:** implementar qualquer lógica real de governança de agentes nesta milestone. O escopo de v3.0 é catálogo + capacidade + analytics; agentes de governança são um produto distinto ainda não especificado.

---

## Feature Dependencies

```
Catálogo de Serviços (CAT-01..07)
    └──requires──> catalog_areas, catalog_systems (já existentes)
    └──enhances──> Dual-channel form+chatbot (CAT-08)
                        └──requires──> frases_gatilho + perguntas_qualificacao (CAT-02)
    └──enhances──> Classificação IA por linguagem livre (CAT-09)
                        └──requires──> Dual-channel (CAT-08)

Vínculo serviço↔processo (CAT-05)
    └──requires──> Catálogo de Serviços (CAT-01)
    └──enables──> Consumo por serviço/sistema/responsável (ANL-02) [sem Tokens: conta vínculos]
    └──enables──> Ledger de tokens por processo (TOK-03) [com Tokens: soma custo_tokens]

Módulo Tokens (TOK-01..08)
    └──requires──> Feature flag por organização (TOK-01)
    └──requires──> custo_tokens preenchido em catalog_services (CAT-03) — mas CAT-03 é nullable e existe independente
    └──requires──> Capacidade por área (TOK-02) antes de qualquer ledger fazer sentido
    └──requires──> Máquina de estados criar→priorizar→executar (TOK-04) antes do ledger registrar reserva/débito
    └──conflicts──> Bloqueio automático por saldo negativo (anti-feature — TOK-05 exige nunca bloquear)

Dashboards de capacidade (ANL-01, ANL-03, ANL-04, ANL-05)
    └──requires──> Módulo Tokens ativo (TOK-02, TOK-03)
    └──conflicts──> Exibição para organizações com módulo OFF (não devem aparecer no menu)

Dashboards de catálogo (ANL-02, ANL-06)
    └──requires──> Catálogo de Serviços (CAT-05, CAT-04)
    └──independent-of──> Módulo Tokens (funciona OFF, com métrica de contagem em vez de custo)

Governança de Agentes (D)
    └──deferred-to──> Milestone futuro dedicado (fora do grafo de dependências de v3.0)
```

### Dependency Notes

- **`custo_tokens` nullable é a decisão arquitetural central:** ela é o que garante que CAT (sempre-on) nunca depende de TOK (opt-in). Toda query de catálogo trata `custo_tokens IS NULL` como estado válido — nunca `0`, que teria significado semântico diferente (custo zero real).
- **Máquina de estados de demanda (TOK-04) precede o ledger:** sem os estados `criada/priorizada/executando/concluída`, não há gatilho claro para `reserva`/`débito`/`estorno` — a feature de ledger sem a máquina de estados é ambígua sobre quando cada evento dispara.
- **Dashboards de Tokens conflitam com organizações OFF:** este é um conflito de visibilidade de UI, não de dado — a mesma tela de dashboard não deve nem tentar renderizar quando a flag está desligada (early return, não estado vazio).
- **Dual-channel (CAT-08) reforça CAT-02:** sem `frases_gatilho`/`perguntas_qualificacao` bem povoados, o chatbot não tem base de classificação — a qualidade desses campos de cadastro determina a qualidade do canal conversacional.

---

## MVP Recommendation

### Launch With (Catálogo — sempre ativo)

- [ ] **CRUD de `catalog_services`** (CAT-01, CAT-02, CAT-07) — sem isso não há v3.0
- [ ] **`custo_tokens` nullable desde o schema inicial** (CAT-03) — decisão que não pode ser retrofitada sem migração dolorosa depois
- [ ] **Vínculos N:N serviço↔sistema e serviço↔processo** (CAT-04, CAT-05) — é o que torna o catálogo consultável e conecta ao domínio existente
- [ ] **Listagem/busca/filtro** (CAT-06) — mínimo para o catálogo ser usável além de poucos itens

### Launch With (Tokens — se o feature flag for priorizado no v3.0)

- [ ] **Feature flag de isolamento** (TOK-01) — pré-requisito não-negociável antes de qualquer outra feature de tokens
- [ ] **Capacidade por área/período** (TOK-02)
- [ ] **Ledger append-only reserva/débito/estorno** (TOK-03)
- [ ] **Máquina de estados criar-não-reserva / priorizar-reserva** (TOK-04)
- [ ] **Overdraft nunca bloqueia** (TOK-05)

### Launch With (Analytics mínimo)

- [ ] **Consumo por serviço/sistema/responsável** (ANL-02) — funciona mesmo com Tokens OFF
- [ ] **Dashboard de saldo por área** (ANL-01) — só quando Tokens ON

### Add After Validation (v3.x)

- [ ] **Dual-channel chatbot NL** (CAT-08, CAT-09) — validar primeiro que o cadastro estruturado tem dados de qualidade (frases_gatilho reais) antes de construir classificação
- [ ] **Trends temporais** (ANL-03) — precisa de histórico acumulado de uso real, não faz sentido no dia 1
- [ ] **Auditoria de alteração de serviço** (CAT-10) e **trilha de ledger** (TOK-07) — valor cresce com o tempo de uso, não bloqueia lançamento
- [ ] **Exportação XLSX de dashboards** (ANL-06) — reaproveita lib existente, baixo custo de adicionar depois

### Future Consideration (v4+)

- [ ] **Heatmaps e funis** (ANL-04, ANL-05) — "profundidade de data science" é objetivo de médio prazo, não do lançamento do módulo
- [ ] **Projeção de saldo futuro** (TOK-08) — exige série histórica madura para ser confiável
- [ ] **Chargeback opcional por área** — estágio de maturidade posterior ao showback, conforme padrão de mercado
- [ ] **Governança de agentes de IA** (seção D) — outro produto; nem entra no roadmap de v3.0

---

## Feature Prioritization Matrix

| Feature | Valor para usuário | Custo de implementação | Prioridade |
|---|---|---|---|
| CRUD `catalog_services` + campos E2 (CAT-01, CAT-02) | HIGH | MEDIUM | P1 |
| `custo_tokens` nullable (CAT-03) | HIGH (decisão estrutural) | LOW | P1 |
| Vínculos N:N sistema/processo (CAT-04, CAT-05) | HIGH | MEDIUM | P1 |
| Feature flag Tokens (TOK-01) | HIGH (protege o catálogo) | MEDIUM | P1 |
| Capacidade + ledger + máquina de estados (TOK-02..05) | HIGH | HIGH | P1 |
| Consumo por serviço/sistema (ANL-02) | HIGH | MEDIUM | P1 |
| Dashboard saldo por área (ANL-01) | HIGH | MEDIUM | P1 |
| Dual-channel chatbot NL (CAT-08, CAT-09) | MEDIUM-HIGH | HIGH | P2 |
| Auditoria/trilha (CAT-10, TOK-07) | MEDIUM | MEDIUM | P2 |
| Export XLSX de tokens (ANL-06) | MEDIUM | LOW | P2 |
| Trends temporais (ANL-03) | MEDIUM | MEDIUM | P2 |
| Heatmaps / funis (ANL-04, ANL-05) | MEDIUM | HIGH | P3 |
| Projeção de saldo futuro (TOK-08) | MEDIUM | MEDIUM-HIGH | P3 |
| Chargeback configurável | LOW (sem demanda validada) | HIGH | P3 |
| Governança de agentes (seção D) | N/A neste produto | N/A | Fora do roadmap |

**Priority key:** P1 = necessário para o objetivo do milestone; P2 = agrega valor real, pode esperar validação; P3 = considerar em milestone futuro.

---

## Padrões de Mercado Observados (Competitor/Reference Analysis)

| Padrão | ServiceNow / Freshservice / InvGate | Serviceware / CostPerform / Google FinOps | Aplicação no Orchestra v3.0 |
|---|---|---|---|
| Catálogo como fonte única para múltiplos canais | Virtual Agent / Freddy AI / VSA todos roteiam para o mesmo item de catálogo, independente do canal (portal, Teams, chat) | — | CAT-08: formulário e chatbot leem/escrevem o mesmo `catalog_services`, nunca uma tabela de "intents" paralela |
| Categorização estruturada antes de automação | Categorias e subcategorias claras antes de IA de roteamento | — | CAT-02: `tipo_servico`/`complexidade` bem definidos antes de CAT-09 (classificação IA) |
| Showback antes de chargeback | — | Unânime nas 5 fontes pesquisadas: nunca começar por chargeback; construir confiança com visibilidade primeiro | TOK-06: v3.0 entrega apenas showback; chargeback é explicitamente adiado |
| Nunca bloquear por dado de capacidade não confiável | — | "Showback builds trust before enforcing financial liability" | TOK-05: overdraft sinaliza, nunca bloqueia — decisão de domínio alinhada ao padrão de mercado, não é escolha arbitrária |
| Catálogo simples > granularidade excessiva | — | "Keep the service catalog simple; only increase granularity when it materially influences decision-making" | Reforça a decisão de não introduzir workflow de aprovação multi-nível nem precificação dinâmica no V1 |

---

## Sources

### Alta confiança (fornecidas pelo usuário / regras do projeto)
- Milestone context do usuário (campos TokenLab E2, regras de negócio reserva/débito/estorno, overdraft nunca bloqueia, criar não reserva) — fonte primária de domínio, tratada como verdade de negócio
- `AGENTS.md` / regras always-applied do workspace — arquitetura existente (catálogo áreas/sistemas/responsáveis, hierarquia Organization→Campaign→Process, stack Next.js/PostgreSQL/OpenAI)
- `.planning/ROADMAP.md`, `.planning/REQUIREMENTS.md`, `.planning/STATE.md` — confirmam que nenhuma pesquisa anterior cobriu catálogo de serviços ou tokens (milestone v2.5/v2.6 são sobre documentos)

### Média confiança (pesquisa de mercado, cruzada entre múltiplas fontes)
- [IT Chargeback Models: How to Pick, Price & Roll Out](https://serviceware-se.com/en/blog/it-chargeback-models-how-to-pick-price-and-roll-out) — showback antes de chargeback, catálogo como single source of truth de preço
- [Showback vs Chargeback vs Hybrid](https://serviceware-se.com/en/blog/showback-vs-chargeback-vs-hybrid-which-it-billing-model) — modelo híbrido como evolução, não ponto de partida
- [What is IT Financial Management (ITFM)?](https://www.costperform.com/it-financial-management-itfm-guide/) — sequência cost taxonomy → showback → chargeback; token allocation como categoria emergente de atenção
- [Cloud FinOps – Shared Services Cost Allocation Whitepaper (Google)](https://services.google.com/fh/files/misc/cloud_finops_shared_services_cost_allocation_whitepaper.pdf) — showback/chargeback como estágios de maturidade "crawl-walk-run"
- [How to Implement a Service Desk Chatbot With InvGate](https://blog.invgate.com/service-desk-chatbot) — chatbot como camada conversacional sobre o mesmo catálogo/formulário, roteamento por categorias e dados coletados definidos no catálogo
- Padrões públicos de ServiceNow Virtual Agent e Freshservice (Freddy AI) — catálogo único servindo portal + canais conversacionais

### Baixa confiança (não verificado nesta sessão — flag para validação)
- Estado atual exato do schema `catalog_areas`/`catalog_systems`/`catalog_responsibles` — não foi possível auditar o código-fonte (`src/`) nesta sessão de pesquisa; recomenda-se validação de schema real antes do roadmap final (ver Gaps)
- Viabilidade de heatmap nativo em `recharts` — não confirmado; pode exigir componente customizado ou lib adicional

---

## Gaps a Endereçar Antes do Roadmap

- **Auditoria de código não realizada:** os arquivos indicados como leitura obrigatória (`.planning/PROJECT.md`, `AI-SPEC.md` de v3.0) não existem neste snapshot do workspace, e o diretório `src/` do Orchestra não está presente nesta cópia local. Antes de fechar o roadmap, confirmar contra o schema real de `catalog_areas`/`catalog_systems`/`catalog_responsibles` (nomes de coluna, convenção de FK, se já existe algum `organization_settings` para hospedar a feature flag).
- **Mecanismo de feature flag ainda não decidido:** se será coluna em `organizations`, tabela `feature_flags` dedicada, ou variável de ambiente por deploy (dado o modelo single-tenant do produto) — decisão de arquitetura, não de feature, mas bloqueia TOK-01.
- **Granularidade do período de capacidade (TOK-02):** mensal é a suposição de mercado mais comum, mas não foi validado contra o material TokenLab se o período é fixo ou configurável por área.
- **Componente de heatmap:** avaliar em fase de planning se `recharts` cobre ou se é necessária lib adicional — impacta estimativa de complexidade de ANL-04.

---

*Feature research for: Orchestra v3.0 — Catálogo de Serviços + Módulo Tokens + Analytics*
*Researched: 2026-07-20*
