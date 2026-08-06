# Handoff — Agente consumidor do Catálogo + abertura de Tickets (Tokens)

**Última revisão:** 2026-07-22  
**Produto:** Orchestra (Discovery Organizacional)  
**Escopo deste doc:** instruir um agente (humano ou LLM) a **consultar o catálogo de serviços**, **classificar pedidos em linguagem natural** e **abrir/gerir tickets** na plataforma.  
**Ambiente de referência PRD:** `https://discovery-organizacional.gvpi7k.easypanel.host`  
**Código:** `Projetos/discovery_organizacional` (repo git na raiz `Área - Automação`, branch `main` → PRD)

---

## 0. Como usar este documento em um chat novo

Cole no início do novo chat:

> Leia e siga integralmente `.cursor/docs/integrations/agent-catalog-tickets-handoff.md`.  
> Objetivo: integrar um agente externo que (1) classifica a demanda no catálogo de serviços Orchestra e (2) cria/atualiza tickets via módulo Tokens (`tokens_demands`).  
> Não invente endpoints. Autentique com cookie `sid`. Confirme `GET /api/tokens/status` antes de criar demandas.

Arquivos-fonte de verdade (se o doc divergir do código, **prevalece o código**):

| Contrato | Path |
|----------|------|
| Tipos catálogo | `src/types/catalog.ts` |
| Tipos tokens / ticket | `src/types/tokens.ts` |
| Classify | `src/lib/catalog/classify-request.ts` + `src/app/api/catalog/classify/route.ts` |
| Demands (tickets) | `src/lib/db/tokens-queries.ts` + `src/app/api/tokens/demands/**` |
| Client HTTP browser | `src/lib/supabase-queries.ts` (nome histórico; **não** usa SDK Supabase) |
| Auth | `src/lib/db/auth.ts`, `src/lib/db/require-auth.ts`, `src/proxy.ts` |
| Feature flag Tokens | `src/lib/tokens/feature.ts` |
| Tenant | `src/lib/org/context.ts` (`ORG_ID`) |
| UI Tokens | `src/app/tokens/page.tsx` |
| UI Catálogo | `src/app/catalog/page.tsx` |

Docs relacionados: `.cursor/docs/api/catalog.md`, `.cursor/docs/lib/db/catalog-auth-rbac.md`, `.cursor/docs/api/auth-session.md`, `.cursor/docs/api/batch-analytics.md`.

---

## 1. Vocabulário (não misturar domínios)

| Termo de negócio | Entidade técnica | O que **não** é |
|------------------|------------------|-----------------|
| **Ticket** (neste handoff) | `tokens_demands` (`TokensDemand`) | Não existe tabela `tickets` |
| **Serviço do catálogo** | `catalog_services` (`CatalogService`) | Não é `Process` de discovery |
| **Área** (catálogo) | `catalog_areas` | Diferente de “Campaign” na UI antiga (“áreas” de discovery), mas campanhas agora linkam via `campaigns.catalog_area_id` |
| **Processo** (discovery) | `processes` | Fluxograma AS-IS, entrevista, score — outro domínio |
| **Classificar** | `POST /api/catalog/classify` | Não cria ticket sozinho |
| **Abrir ticket** | `POST /api/tokens/demands` | Cria demanda em status `criada` **sem** lançamento no ledger |

**Regra de ouro:** o fluxo do agente de atendimento/automação de fila é:

```text
utterance do usuário
  → POST /api/catalog/classify
  → (se matched) POST /api/tokens/demands  { service_id, area_id, custo_tokens, title, competencia }
  → opcionalmente PATCH /api/tokens/demands/:id  { status }  // FSM
```

Se o produto quiser abrir um **processo de discovery** (mapa AS-IS), isso é outro fluxo (`POST /api/processes`, UI `/processes/new`) e **não** substitui o ticket Tokens.

---

## 2. Arquitetura e hierarquia de dados

```text
Organization  (1 por deploy — ORG_ID em env)
│
├── catalog_areas
│     ├── campaigns.catalog_area_id  →  processes  (discovery)
│     ├── catalog_responsibles.area_id?
│     ├── catalog_services.area_id
│     │     ├── catalog_service_systems  ↔  catalog_systems
│     │     ├── catalog_service_processes ↔ processes
│     │     ├── catalog_service_embeddings (pgvector)
│     │     └── catalog_service_audit
│     └── tokens_*  (por area_id + competencia YYYY-MM)
│           ├── tokens_capacity
│           ├── tokens_demands   ← TICKET
│           ├── tokens_ledger    (append-only)
│           └── VIEW tokens_balances
│
└── catalog_systems  (também referenciados em nós do fluxograma)
```

**Single-tenant:** todas as queries de catálogo/tokens filtram `organization_id = getOrganizationId()` (`process.env.ORG_ID`). O cliente **não** envia `organization_id` no body.

**Migrations canônicas:** `db/migrations/` (016 org, 017 áreas/sistemas/responsáveis, 020 serviços, 021 embeddings, 022 classify events, 023 tokens, 024 link campanha↔área). Aplicadas no boot Docker via `scripts/migrate.mjs` (hoje orquestrado por `scripts/docker-boot.mjs`).

---

## 3. Pré-requisitos de ambiente

| Variável | Obrigatório | Uso |
|----------|-------------|-----|
| `ORG_ID` | Sim | UUID da organização do deploy |
| `DATABASE_URL` | Sim | PostgreSQL (`postgresql://` ou `postgresql+asyncpg://` — normalizado em `normalize-database-url.ts`) |
| `SESSION_SECRET` | Sim (≥32 chars) | HMAC do cookie `sid`. **Evitar `$` sem escape** no Compose (`$$`) |
| `OPENAI_API_KEY` | Sim para classify | Embeddings + gpt-4o no classify |
| `TOKENS_MODULE_ENABLED` | Sim para tickets | `true` / `1` / `yes` |
| `NEXT_PUBLIC_TOKENS_MODULE_ENABLED` | Recomendado | Fallback de UI; runtime usa `/api/tokens/status` |

**Checagem rápida:**

```http
GET /api/tokens/status
Cookie: sid=...
→ 200 { "enabled": true }
```

Se `enabled: false`, **não** chame `/api/tokens/demands` (responde 404). Catálogo e classify continuam disponíveis.

---

## 4. Autenticação (crítico para agente externo)

### 4.1 O que existe

- Login email + senha bcrypt → cookie HTTP-only `sid` (HMAC, ~30 dias, `SameSite=Lax`, `Secure` em PRD).
- Roles: `admin` | `analista` | `respondente`.
- Catálogo + Tokens (exceto status) exigem **`admin` ou `analista`**.
- **Não existe** API key, Bearer service-account, OAuth machine-to-machine ou header `X-Api-Key`.

### 4.2 Fluxo obrigatório do agente

1. `POST /api/auth/session` com JSON `{ "email": "...", "password": "...", "mode": "login" }`.
2. Persistir o `Set-Cookie: sid=...`.
3. Em todas as chamadas seguintes: header `Cookie: sid=<valor>` (ou jar de cookies).
4. Opcional: `GET /api/auth/session` → `{ session: { userId, email, role } | null }`.

### 4.3 Proxy (`src/proxy.ts`)

Quase todas as rotas `/api/*` exigem sessão. Exceções relevantes: sessão auth, `GET /api/campaigns/by-slug/...`, `POST /api/processes` (público do discovery), callback Miro.

Sem cookie válido → **401**.

### 4.4 Conta operacional

- Primeiro usuário do ambiente costuma ser `admin`.
- Usuário criado depois via signup padrão pode ser `respondente` (sem acesso a catálogo/tokens).
- **Provisionar** um usuário `analista` ou `admin` dedicado ao agente (via `/settings` ou SQL/`users`).

### 4.5 Gap conhecido

Não há autenticação de máquina. Opções futuras (fora do escopo atual): token de serviço, mTLS, ou rota interna na rede Docker. Até lá, o agente usa credenciais de usuário.

---

## 5. Fluxo ponta a ponta recomendado (agente)

```mermaid
sequenceDiagram
  participant U as Usuário / Canal
  participant A as Agente integrador
  participant O as Orchestra API

  A->>O: POST /api/auth/session (login)
  O-->>A: Set-Cookie sid
  A->>O: GET /api/tokens/status
  O-->>A: { enabled: true }

  U->>A: "Preciso de X..."
  A->>O: POST /api/catalog/classify { utterance, area_id? }
  alt status = matched
    O-->>A: service + confidence
    A->>O: POST /api/tokens/demands { title, area_id, competencia, custo_tokens, service_id }
    O-->>A: 201 TokensDemand (status=criada)
    A-->>U: Ticket aberto + id
  else needs_clarification
    O-->>A: clarification_question
    A-->>U: Pergunta de clarificação
  else no_match / out_of_scope
    A-->>U: Fora do catálogo / sem match
  end
```

### 5.1 Pseudocódigo de decisão pós-classify

```text
result = classify(utterance, area_id?)

switch result.status:
  case "matched":
    if result.service is null → tratar como no_match
    title = derivar de utterance (curto) ou result.service.nome
    area_id = result.service.area_id
    custo = result.service.custo_tokens ?? 0   # pode ser null se Tokens OFF no CRUD
    competencia = YYYY-MM atual (UTC ou TZ do negócio — UI usa mês local do browser)
    demand = createDemand({ title, area_id, competencia, custo_tokens: custo, service_id: result.service.id })
    return { ok: true, demand_id: demand.id, status: demand.status }

  case "needs_clarification":
    return { ok: false, ask: result.clarification_question, candidates: result.candidates }

  case "no_match":
    return { ok: false, reason: "no_match", candidates: result.candidates }

  case "out_of_scope":
    return { ok: false, reason: "out_of_scope" }
```

### 5.2 Após criar o ticket

- Status inicial: **`criada`**.
- **Não** gera lançamento no ledger na criação.
- Para “entrar na fila de capacidade”: `PATCH .../demands/{id}` `{ "status": "priorizada" }` → gera **reserva** se `custo_tokens > 0`.
- **Overdraft é permitido:** priorizar **nunca** é bloqueado por saldo negativo (regra TOK-04 do produto).

---

## 6. Contratos HTTP detalhados

Base URL PRD: `https://discovery-organizacional.gvpi7k.easypanel.host`  
Headers comuns: `Content-Type: application/json`, `Cookie: sid=...`

### 6.1 Auth

```http
POST /api/auth/session
{ "email": "agente@foursys.com.br", "password": "***", "mode": "login" }
```

### 6.2 Status do módulo Tokens

```http
GET /api/tokens/status
→ 200 { "enabled": true | false }
```

Roles: `admin` | `analista` | `respondente`.

### 6.3 Listar áreas (para filtrar classify / escolher area_id)

```http
GET /api/catalog/areas
→ CatalogArea[]
```

Campos relevantes: `id`, `name`, `code`, `process_count?`.

### 6.4 Listar / buscar serviços

```http
GET /api/catalog/services?area_id=<uuid>&ativo=true&q=<texto>&tipo_servico=&complexidade=P|M|G
→ CatalogService[]
```

Campos úteis ao agente: `id`, `area_id`, `nome`, `descricao`, `tipo_servico`, `custo_tokens`, `complexidade`, `frases_gatilho` (exibido na UI como **Palavras-chave**), `perguntas_qualificacao`, **SLA tipado** (`sla_valor` + `sla_unidade`: `horas_corridas` \| `dias_corridos` \| `dias_uteis`) + `sla_text` (notas), `ativo`, `system_ids?`, `area_name?`.

### 6.5 Classify (motor de matching)

```http
POST /api/catalog/classify
{
  "utterance": "texto livre do pedido",
  "area_id": "<uuid opcional>",
  "complexidade": "P" | "M" | "G",   // opcional
  "top_k": 8                           // opcional
}
```

**Resposta (`ClassifyCatalogOutput`):**

```json
{
  "status": "matched | needs_clarification | no_match | out_of_scope",
  "service": { /* CatalogService completo ou null */ },
  "confidence": "high | medium | low | none",
  "clarification_question": "string|null",
  "candidates": [{ "id": "uuid", "nome": "…", "score": 0.0 }],
  "retrieval": { "mode": "hybrid|…", "model": "…" }
}
```

**Comportamento interno (resumo):**

1. Embedding da utterance (`text-embedding-3-small`) quando há `OPENAI_API_KEY`.
2. Retrieval híbrido FTS + vector em `catalog_services` ativos (`hybridRetrieveCatalogServices`).
3. Shortlist → agente JSON gpt-4o escolhe `service_id` **somente** entre IDs da shortlist (anti-hallucination).
4. Evento auditado em `catalog_classify_events`.
5. Persistência: `actorUserId` do usuário autenticado.

**Como o agente deve tratar confiança:**

| status | Ação sugerida |
|--------|----------------|
| `matched` + `high`/`medium` | Abrir ticket com `service_id` |
| `matched` + `low` | Preferir confirmar com usuário **ou** perguntar usando `candidates` |
| `needs_clarification` | Enviar `clarification_question` ao usuário; reclassificar com resposta concatenada |
| `no_match` | Não inventar serviço; oferecer lista de candidates ou handoff humano |
| `out_of_scope` | Recusar / encaminhar fora do catálogo |

### 6.6 Criar ticket (demanda)

```http
POST /api/tokens/demands
{
  "title": "Resumo curto do pedido",
  "area_id": "<uuid da catalog_areas>",
  "competencia": "2026-07",
  "custo_tokens": 8,
  "service_id": "<uuid catalog_services ou null>"
}
→ 201 TokensDemand
```

Obrigatórios: `title`, `area_id`, `competencia` (`YYYY-MM`).  
`custo_tokens` default `0`.  
`created_by` = userId da sessão.  
Status inicial: `criada`.

### 6.7 Listar tickets

```http
GET /api/tokens/demands?status=criada&area_id=<uuid>&competencia=2026-07
→ TokensDemand[]
```

### 6.8 Transicionar ticket (FSM)

```http
PATCH /api/tokens/demands/<id>
{ "status": "priorizada" }
```

**Transições válidas:**

```text
criada     → priorizada | cancelada
priorizada → executada  | cancelada
executada  → concluida  | cancelada
concluida  → ∅
cancelada  → ∅
```

**Efeitos no ledger (`tokens_ledger`):**

| Transição | Lançamentos |
|-----------|-------------|
| `criada → priorizada` | `reserva` (= custo) se custo > 0 |
| `* → concluida` | `estorno` (libera reserva) + `debito` (consumo) |
| `priorizada\|executada → cancelada` | `estorno` |
| Criação; `priorizada → executada` | nenhum |

**Saldo (VIEW):**  
`available = capacity - reserved - consumed + estorno`  
`overdraft = available < 0` — **informativo**, não bloqueia PATCH.

### 6.9 Capacidade e saldos (contexto para o agente)

```http
GET /api/tokens/capacity?competencia=2026-07&area_id=
GET /api/tokens/balances?competencia=2026-07&area_id=
POST /api/tokens/capacity
{ "area_id", "competencia", "capacity_tokens", "headcount?", "notes?" }
```

O agente de abertura de ticket **não precisa** criar capacidade; isso é operação analista na UI `/tokens` (aba Capacidade).

### 6.10 Analytics (opcional)

```http
GET /api/analytics/snapshot
→ { catalog: { coverage, classify_funnel }, tokens: null | { … } }
```

Namespace `tokens` só vem preenchido se o módulo estiver ON.

---

## 7. Tipos TypeScript (contratos)

### CatalogArea / CatalogService (resumo)

Ver `src/types/catalog.ts`. Destaques de `CatalogService`:

- `complexidade`: `"P" | "M" | "G"`
- `custo_tokens`: `number | null` — omitido/null se Tokens OFF no servidor
- `frases_gatilho`, `perguntas_qualificacao`: arrays string — termo de produto de `frases_gatilho` passou a ser **palavras-chave** na UI; o campo JSON permanece `frases_gatilho` (agentes existentes não precisam de alteração)
- `ativo`: soft-delete = `false`
- `system_ids?`, `process_ids?`: joins N:N

### TokensDemand

Ver `src/types/tokens.ts`:

- `status`: `criada | priorizada | executada | concluida | cancelada`
- `service_id`: `string | null`
- `competencia`: `YYYY-MM`
- `custo_tokens`: number
- `area_name?`, `service_nome?` em listagens

---

## 8. UI humana (para validação / ops)

| Rota | Função |
|------|--------|
| `/catalog` | CRUD Áreas, Sistemas, Serviços, Responsáveis |
| `/tokens` | Abas: Saldo, Capacidade, Demandas, Analytics |
| `/dashboard` | **Não** deve misturar analytics de Tokens (isolado em `/tokens`) |

Bug já corrigido em PRD: trocar área na aba Capacidade **não** deve resetar para Saldo (`src/app/tokens/page.tsx` — tab controlada + load sem deps de `capAreaId`).

---

## 9. Exemplos curl (copiar/adaptar)

```bash
BASE=https://discovery-organizacional.gvpi7k.easypanel.host
COOKIE_JAR=/tmp/orchestra-sid.txt

# 1) Login
curl -sS -c "$COOKIE_JAR" -b "$COOKIE_JAR" -X POST "$BASE/api/auth/session" \
  -H "Content-Type: application/json" \
  -d '{"email":"SEU_USER","password":"SUA_SENHA","mode":"login"}'

# 2) Tokens on?
curl -sS -b "$COOKIE_JAR" "$BASE/api/tokens/status"

# 3) Classify
curl -sS -b "$COOKIE_JAR" -X POST "$BASE/api/catalog/classify" \
  -H "Content-Type: application/json" \
  -d '{"utterance":"Preciso de um mapeamento do processo de conciliação fiscal"}'

# 4) Criar ticket (preencher UUIDs do classify)
curl -sS -b "$COOKIE_JAR" -X POST "$BASE/api/tokens/demands" \
  -H "Content-Type: application/json" \
  -d '{
    "title":"Mapeamento conciliação fiscal",
    "area_id":"UUID_AREA",
    "competencia":"2026-07",
    "custo_tokens":8,
    "service_id":"UUID_SERVICE"
  }'

# 5) Priorizar
curl -sS -b "$COOKIE_JAR" -X PATCH "$BASE/api/tokens/demands/UUID_DEMAND" \
  -H "Content-Type: application/json" \
  -d '{"status":"priorizada"}'
```

No browser/client Orchestra, o equivalente está em `src/lib/supabase-queries.ts`:

- `getCatalogAreas`, `getCatalogServices`, …
- `getTokensDemands`, `createTokensDemand`, `transitionTokensDemand`, …
- **Não há** helper `classifyCatalog*` — classify é só via `fetch` direto à rota.

---

## 10. Regras de negócio que o agente **não** pode violar

1. Não inventar `service_id` fora do retorno do classify / GET services.
2. Não enviar `organization_id` no body (tenant vem do env do servidor).
3. Não assumir que saldo insuficiente impede priorização.
4. Não usar role `respondente` para catálogo/tickets.
5. Não tratar `Campaign`/`Process` como ticket Tokens.
6. Soft-delete de serviço (`ativo=false`): classify só considera ativos; não reabrir ticket apontando serviço inativo.
7. `competencia` sempre `YYYY-MM` válido.
8. Transições fora da FSM → 400 `"Transição…"`.

---

## 11. Mapa de arquivos para implementação / debug

| Camada | Arquivos |
|--------|----------|
| API catálogo | `src/app/api/catalog/**/route.ts` |
| API tokens | `src/app/api/tokens/**/route.ts` |
| Queries catálogo | `src/lib/db/catalog-queries.ts`, `catalog-services-queries.ts`, `catalog-retrieval-queries.ts` |
| Queries tokens | `src/lib/db/tokens-queries.ts`, `tokens-analytics-queries.ts` |
| Classify | `src/lib/catalog/classify-request.ts`, `embed-service.ts`, `compose-service-document.ts`, `sync-service-search-index.ts` |
| Feature flag | `src/lib/tokens/feature.ts`, `src/hooks/use-tokens-module-enabled.ts` |
| Testes | `src/app/api/catalog/**/*.test.ts`, `src/app/api/tokens/**/*.test.ts`, `src/lib/db/tokens-queries.test.ts` |
| SQL | `db/migrations/020_*.sql` … `024_*.sql` |

Deploy PRD: skill `.cursor/skills/easypanel-deploy/SKILL.md` + `.cursor/deploy/environments.local.json` (gitignored). Compose service: `automacoes_inteligentes` / `discovery_organizacional`.

---

## 12. Gaps e próximos passos de integração

| Gap | Impacto | Sugestão |
|-----|---------|----------|
| Sem API key / service account | Agente depende de user+senha+cookie | Epico de auth máquina + `requireAuth` dual |
| Sem wrapper client para classify | Fácil esquecer contrato | Adicionar `classifyCatalogRequest()` em `supabase-queries.ts` |
| Sem webhook de demanda criada | Integrações push impossíveis | Hook outbox / webhook assinatura |
| Sem API pública de listagem de `catalog_classify_events` | Observabilidade limitada | `GET /api/catalog/classify/events` |
| Governança UI stub | `/governance/agent-queries` incompleto | Completar GOV-01 |
| Docs antigos ainda citam stub `process_count=0` | Confusão | Preferir este handoff + código |

### SLA tipado (Phase 60) — fechado

- Catálogo: `sla_valor` + `sla_unidade` (`horas_corridas` \| `dias_corridos` \| `dias_uteis`) + `sla_text` notas. Sem `horas_uteis`. `dias_uteis` pula sáb/dom **sem** feriados BR.
- Demanda: ao criar com `service_id`, snapshot `sla_valor`/`sla_unidade`/`sla_text`/`sla_due_at` (clock = `created_at`). Sem backfill.
- Estouro: badge informativo na UI Tokens (`SLA estourado`). **Não** bloqueia nem altera FSM / `transitionTokensDemand` (D-01).

---

## 13. Prompt-modelo para o agente consumidor (colar no system prompt)

```text
Você é o agente de classificação e abertura de tickets do Orchestra (Foursys).

Fontes de verdade:
- Catálogo de serviços: APIs /api/catalog/*
- Matching NL: POST /api/catalog/classify
- Tickets: POST/PATCH /api/tokens/demands (entidade tokens_demands)

Autenticação: cookie sid obtido via POST /api/auth/session. Sempre enviar o cookie.
Antes de criar ticket: GET /api/tokens/status deve retornar enabled=true.

Fluxo:
1) Classificar utterance do usuário com classify.
2) Se matched: criar demanda com service_id, area_id do serviço, custo_tokens do serviço (ou 0),
   title curto, competencia YYYY-MM do mês corrente.
3) Se needs_clarification: faça APENAS a clarification_question; não invente serviço.
4) Se no_match/out_of_scope: não abra ticket; explique e ofereça candidates se houver.

FSM de status (só altere se o fluxo operacional pedir):
criada → priorizada → executada → concluida; cancelada a partir de criada/priorizada/executada.
Priorizar NÃO é bloqueado por saldo negativo.

Nunca invente UUIDs. Nunca confunda Process de discovery com ticket Tokens.
Responda ao usuário em português.
```

---

## 14. Checklist de continuidade (próximo chat)

- [ ] Confirmar PRD com `GET /api/tokens/status` → `enabled: true`
- [ ] Credencial `analista`/`admin` provisionada para o agente
- [ ] Seed mínimo: ≥1 área, ≥1 serviço ativo com `custo_tokens` e `frases_gatilho`
- [ ] Capacidade mensal cadastrada em `/tokens` (ops) para as áreas usadas
- [ ] Implementar cliente HTTP com cookie jar (Python `httpx`, Node `fetch`+tough-cookie, etc.)
- [ ] Implementar loop clarify → reclassify
- [ ] Definir se o agente **prioriza** automaticamente ou só cria em `criada`
- [ ] (Opcional) Persistir `demand.id` no sistema externo (ITSM / Teams / etc.)
- [ ] (Futuro) Epico auth máquina + webhooks

---

## 15. Histórico recente relevante (contexto de sessão)

- Sync campanha ↔ `catalog_areas` + `process_count` real (migration `024`).
- Módulo Tokens isolado em `/tokens` (não no dashboard).
- Flag Tokens via `/api/tokens/status` em runtime.
- Fix UI: select de área na Capacidade não volta para Saldo.
- Deploy PRD endurecido: `scripts/docker-boot.mjs` + entrypoint com `setpriv`/`runuser`.

Fim do handoff.
