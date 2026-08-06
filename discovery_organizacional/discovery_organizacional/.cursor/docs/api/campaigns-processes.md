# API — Campaigns e Processes

**Última revisão:** 2026-06-22  
**Fontes:** `src/app/api/campaigns/**`, `src/app/api/processes/**`

RBAC padrão: `admin`, `analista`. Proxy exige sessão exceto onde indicado.

---

## Campanhas

| Método | Path | Body | Delegates | Erros |
|--------|------|------|-----------|-------|
| GET | `/api/campaigns` | — | `getCampaigns` | 401, 403 |
| POST | `/api/campaigns` | name, area, description, slug?, mode? | `createCampaign` | 201 |
| GET | `/api/campaigns/[id]` | — | `getCampaign` | 404 |
| PATCH | `/api/campaigns/[id]` | whitelist name/area/description/status | `updateCampaign` | 400 |
| DELETE | `/api/campaigns/[id]` | — | `deleteCampaign` | — |
| GET | `/api/campaigns/by-slug/[slug]` | — | `getCampaignBySlug` | **Público** |

---

## Processos CRUD

| Método | Path | RBAC / Access | Delegates |
|--------|------|---------------|-----------|
| GET | `/api/processes` | admin, analista | `getProcesses` |
| POST | `/api/processes` | **Público** | `createProcess` |
| GET | `/api/processes/[id]` | + assertProcessAccess | `getProcess` |
| PATCH | `/api/processes/[id]` | admin, analista | `updateProcess` |
| DELETE | `/api/processes/[id]` | admin, analista | `deleteProcess` |
| GET | `/api/processes/by-campaign/[campaignId]` | admin, analista | `getProcessesByCampaign` |

---

## Criação especializada

| Método | Path | Body | Notas |
|--------|------|------|-------|
| POST | `/api/processes/blank` | name, campaignId?, creationMethod? | Manual |
| POST | `/api/processes/from-description` | name, description, campaignId? | Seed Q3/Q11 |
| POST | `/api/processes/from-import` | multipart name, campaignId?, file? | Import inline; maxDuration 60s |
| POST | `/api/processes/batch` | campaignId, processNames[] | Lote |
| POST | `/api/processes/full-export` | `{ ids: string[] }` | `getProcessesFullExport` |

---

## Stage e automação

| Método | Path | Body | Delegates |
|--------|------|------|-----------|
| PATCH | `/api/processes/[id]/stage` | stage, note?, allowSkip? | `updateProcessStage` — 422 StageTransitionError |
| GET | `/api/processes/[id]/stage` | — | `getStageHistory` |
| POST | `/api/processes/[id]/automation-prefill` | — | `runAutomationPrefill`, upserts — 422 sem fluxograma |

Ver [flowchart-endpoints.md](flowchart-endpoints.md) para AS-IS.
