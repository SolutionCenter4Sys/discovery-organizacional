# Cliente HTTP — `supabase-queries.ts`

**Última revisão:** 2026-06-22  
**Fonte:** `src/lib/supabase-queries.ts`

Wrapper **fetch** tipado para todas as rotas `/api/*`. Nome "supabase" é legado — **não usa SDK Supabase**. Todas as funções usam `credentials: "include"` (cookie `sid`).

## Helper interno `api<T>(path, init?)`

| Campo | Detalhe |
|-------|---------|
| Objetivo | Centralizar fetch + parse JSON + erros |
| Lógica | Se `!res.ok` → lança `Error("API {path} → {status}: {body}")` |
| Exceção | `uploadFlowchartDocument` / `applyVisualImport` lançam `ImportApiError` |

---

## Campaigns

| Função | HTTP | Objetivo | Retorno | Erros |
|--------|------|----------|---------|-------|
| `getCampaigns` | GET `/api/campaigns` | Lista campanhas | `Campaign[]` | throw |
| `getCampaign(id)` | GET `/api/campaigns/{id}` | Busca por ID | `Campaign \| null` | swallow → null |
| `getCampaignBySlug(slug)` | GET `/api/campaigns/by-slug/{slug}` | Link público | `Campaign \| null` | swallow → null |
| `createCampaign` | POST `/api/campaigns` | Cria área | `Campaign` | throw |
| `updateCampaign` | PATCH `/api/campaigns/{id}` | Atualiza | `Campaign` | throw |
| `deleteCampaign` | DELETE `/api/campaigns/{id}` | Remove | void | throw |

---

## Catalog

| Função | HTTP | Objetivo |
|--------|------|----------|
| `getCatalogAreas` | GET `/api/catalog/areas` | Lista áreas catálogo |
| `createCatalogArea` | POST | Cria área |
| `updateCatalogArea` | PATCH `/{id}` | Atualiza |
| `deleteCatalogArea` | DELETE `/{id}` | Remove |
| `getCatalogSystems` | GET `/api/catalog/systems` | Lista sistemas |
| `createCatalogSystem` | POST | Cria sistema |
| `updateCatalogSystem` | PATCH `/{id}` | Atualiza |
| `deleteCatalogSystem` | DELETE `/{id}` | Remove |
| `getCatalogSystemsUsage` | GET `/api/catalog/systems/usage` | Uso cross-processo |
| `getCatalogResponsibles(areaId?)` | GET `/api/catalog/responsibles` | Lista responsáveis |
| `createCatalogResponsible` | POST | Cria |
| `updateCatalogResponsible` | PATCH `/{id}` | Atualiza |
| `deleteCatalogResponsible` | DELETE `/{id}` | Remove |

---

## Processes

| Função | HTTP | Objetivo |
|--------|------|----------|
| `getProcesses` | GET `/api/processes` | Lista com scores |
| `getProcessesByCampaign(id)` | GET `/api/processes/by-campaign/{id}` | Por campanha |
| `getProcess(id)` | GET `/api/processes/{id}` | Detalhe | null se 404 |
| `createProcess` | POST `/api/processes` | Cria (público em `/d/*`) |
| `createProcessesBatch` | POST `/api/processes/batch` | Lote |
| `updateProcess` | PATCH `/api/processes/{id}` | Atualiza |
| `deleteProcess` | DELETE | Remove |
| `triggerAutomationPrefill(id)` | POST `.../automation-prefill` | Prefill IA |

---

## Responses / Scores

| Função | HTTP | Objetivo |
|--------|------|----------|
| `getResponses(processId)` | GET `/api/responses/{id}` | Q11–Q20 |
| `upsertResponse` | POST `/api/responses/upsert` | Upsert pergunta |
| `upsertScore` | POST `/api/scores/upsert` | Score agregado |

---

## Dashboard / Chat

| Função | HTTP | Objetivo |
|--------|------|----------|
| `getDashboardStats` | GET `/api/dashboard` | KPIs + processos |
| `getResponseCounts` | GET `/api/dashboard/response-counts` | Contagem respostas |
| `getFlowchartReviewStats` | GET `/api/flowchart/review-stats` | IA não revisada |
| `getChatMessageCounts` | GET `/api/chat-messages/counts` | Msgs por processo |
| `getChatMessages(id)` | GET `/api/chat-messages/{id}` | Histórico |
| `saveChatMessage` | POST `/api/chat-messages` | Persiste msg |

---

## Flowchart (resumo — detalhe em API doc)

| Função | HTTP | Objetivo |
|--------|------|----------|
| `getFlowchart` | GET `.../flowchart` | Versão ativa |
| `listFlowchartVersions` | GET `.../versions` | Histórico |
| `getFlowchartVersion` | GET `.../versions/{v}` | Versão específica |
| `getFlowchartDraft` / `saveFlowchartDraft` | GET/PUT `.../draft` | Rascunho |
| `publishFlowchartVersion` | POST `.../publish` | Nova versão |
| `validateFlowchartInput` | POST `.../validate-input` | Agentes 1+2 |
| `startBlankFlowchart` | POST `.../start-blank` | Canvas vazio |
| `generateFlowchartReview` | POST `.../review` | Agent 3 |
| `approveFlowchart` | POST `.../approve` | Agent 5 |
| `sendFlowchartChat` / `getFlowchartChat` | POST/GET `.../chat` | Chat IA |
| `patchFlowchartFields` | PATCH `.../fields` | Metadados |
| `saveReactflowJson` | PUT `.../reactflow` | Autosave |
| `migrateFlowchartToReactflow` | POST `.../migrate` | Mermaid→RF |
| `relayoutFlowchart` | POST `.../layout` | Dagre |
| `patchFlowchartLayoutMode` | PATCH `.../view-mode` | Swimlane |
| Lanes CRUD | `.../lanes` | Swim lanes |
| Comments CRUD | `.../comments` | Comentários nó |
| `uploadFlowchartDocument` | POST `.../upload-document` | Preview import |
| `applyVisualImport` | POST `.../upload-document/apply` | Aplica grafo |

---

## Miro / Stage

| Função | HTTP | Objetivo |
|--------|------|----------|
| `getMiroStatus` | GET `/api/miro/status` | OAuth status |
| `importMiroFrame` | POST `.../import-miro` | Import frame |
| `updateProcessStageHttp` | PATCH `.../stage` | Kanban stage |
| `getProcessStageHistory` | GET `.../stage` | Histórico |

---

## Tipos exportados

`ImportApiError`, `AutomationPrefillResult`, `VisualImportPreview`, `VisualImportSuccess`, `CatalogSystemUsageRow`, `MiroStatusResponse`, `FlowchartReviewStats`, `ChatMessageRow`, `FlowchartChatTurn`, etc.

---

## Auth

Autenticação client-side: `src/lib/supabase-auth.ts` (`signIn`, `signUp`, `signOut`, `getSession`, `onAuthStateChange`).
