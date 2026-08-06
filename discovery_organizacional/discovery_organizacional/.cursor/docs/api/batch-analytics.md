# API — Dashboard, Analytics e Batch

**Última revisão:** 2026-06-22

RBAC: `admin`, `analista`.

---

## Dashboard

| Método | Path | Delegates |
|--------|------|-----------|
| GET | `/api/dashboard` | `getDashboardStats` |
| GET | `/api/dashboard/response-counts` | `getResponseCounts` |
| GET | `/api/flowchart/review-stats` | `getFlowchartReviewStats` |
| GET | `/api/analytics/snapshot` | `getAnalyticsSnapshot` (cobertura catálogo + tokens se flag ON) |

---

## Tokens (feature flag)

Rotas `/api/tokens/*` retornam **404** se `TOKENS_MODULE_ENABLED` OFF.

| Path | Notas |
|------|-------|
| `/api/tokens/capacity` | GET/POST upsert por área + competência |
| `/api/tokens/balances` | VIEW de saldo |
| `/api/tokens/demands` | CRUD + PATCH status FSM |

---

## IA analítica (OpenAI gpt-4o)

| Método | Path | Body | Pré-condição |
|--------|------|------|--------------|
| POST | `/api/cross-reference` | `{ processes[] }` | ≥2 processos |
| POST | `/api/executive-report` | `{ processes, stats }` | — |
| POST | `/api/area-intelligence` | `{ processes[] }` | ≥2 processos |

Response: `{ analysis }` ou `{ report }` (Markdown).

---

## POST /api/batch-import (legado)

| Campo | Detalhe |
|-------|---------|
| Body | multipart `campaign_id`, `files[]` |
| Delegates | OpenAI batch prompt, SQL direto, `scoring-engine` |
| Response | `{ total, success, errors, results[] }` por arquivo |

UI `/import` redireciona para `/campaigns` — API ainda disponível.
