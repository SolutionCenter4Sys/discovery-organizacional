# DB — Core Queries

**Última revisão:** 2026-06-22  
**Fonte:** `src/lib/db/queries.ts`

CRUD de campanhas, processos, respostas, scores, dashboard, chat e pipeline de estágios.

---

### getCampaigns()

| Campo | Detalhe |
|-------|---------|
| Objetivo | Listar campanhas da org |
| Tabelas | `campaigns` |
| Lógica | Filtra `organization_id = ORG_ID OR NULL` (legado); ORDER BY `created_at DESC` |
| Retorno | `Campaign[]` |

### getCampaign(id) / getCampaignBySlug(slug)

| Campo | getCampaign | getCampaignBySlug |
|-------|-------------|-------------------|
| Objetivo | Por ID + org | Por slug público |
| Retorno | `Campaign \| null` | `Campaign \| null` |
| Nota | Filtro org | Sem filtro org (rota pública) |

### createCampaign / updateCampaign / deleteCampaign

- **create:** gera `slug` via `slugify(name)`; INSERT name, area, description, mode
- **update:** whitelist `ALLOWED_CAMPAIGN_COLUMNS`; SET dinâmico
- **delete:** DELETE por id

### getProcesses() / getProcessesByCampaign(campaignId) / getProcess(id)

- JOIN `processes` + LEFT `scores` + `campaigns`
- `attachScore` embute JSON de score
- `area_name` fallback para `campaigns.name`

### createProcess / createProcessesBatch / updateProcess / deleteProcess

| Função | Lógica chave |
|--------|--------------|
| `createProcess` | INSERT; opcional `recordProcessCreated` → `process_stage_history` |
| `createProcessesBatch` | Multi-row INSERT mesmo `campaign_id` |
| `updateProcess` | Whitelist `ALLOWED_PROCESS_COLUMNS` |
| `deleteProcess` | DELETE (FK cascade dependentes) |

### getResponses / upsertResponse

- SELECT ordenado por `question_number`
- Upsert: `ON CONFLICT (process_id, question_number) DO UPDATE`

### upsertScore

- INSERT ~19 métricas PA/FTE/ROI
- `ON CONFLICT (process_id) DO UPDATE`

### getDashboardStats()

- Delega `getProcesses()`; agrega totais, completed, soma FTE/ROI

### getResponseCounts / getChatMessageCounts

- `GROUP BY process_id` → `Record<string, number>`

### getChatMessages / saveChatMessage

- Tabela `chat_messages`; metadata JSON opcional

### updateProcessStage(processId, stage, note?, userId?, allowSkip?)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Transição auditada de `process_stage` |
| Validação | Lista fixa `created`→…→`automated`; salto >1 bloqueado |
| Erros | `StageTransitionError`, `Error` se processo inexistente |
| Side effect | INSERT `process_stage_history` + UPDATE processo |

### getStageHistory(processId)

- JOIN `users` para email do autor

### promoteProcessToMapped(processId)

- No-op se já ≥ `mapped`; senão `updateProcessStage(..., allowSkip=true)`

### appendStageAuditEntry

- INSERT histórico sem mudar stage (nota only)

---

## Helpers

- `pickAllowedUpdates(body, allowedSet)` — sanitiza PATCH
- `ALLOWED_CAMPAIGN_COLUMNS`, `ALLOWED_PROCESS_COLUMNS` — whitelists PLAT-07
