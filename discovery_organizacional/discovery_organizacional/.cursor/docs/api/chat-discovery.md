# API — Chat e Discovery

**Última revisão:** 2026-06-22  
**Fontes:** `src/app/api/chat/**`, `chat-messages/**`, `responses/**`, `scores/**`, `document-analysis/**`, `video-analysis/**`

---

## POST /api/chat

| Campo | Detalhe |
|-------|---------|
| RBAC | admin, analista, respondente |
| Body | `{ messages[], mode?: quick\|deep\|rediscovery, rediscoveryContext? }` |
| Response | `{ message, data }` — JSON em bloco `<data>` |
| Modelo | gpt-4o streaming |

---

## Chat messages

| Método | Path | Access |
|--------|------|--------|
| POST | `/api/chat-messages` | assertProcessAccess |
| GET | `/api/chat-messages/[processId]` | assertProcessAccess |
| GET | `/api/chat-messages/counts` | admin, analista |

---

## Responses / Scores

| Método | Path | Body |
|--------|------|------|
| GET | `/api/responses/[processId]` | — |
| POST | `/api/responses/upsert` | QuestionResponse fields |
| POST | `/api/scores/upsert` | ProcessScore fields |

Scoring client-side: [../lib/scoring-and-completeness.md](../lib/scoring-and-completeness.md).

---

## POST /api/document-analysis

| Campo | Detalhe |
|-------|---------|
| RBAC | admin, analista, respondente (+ assertProcessAccess se process_id) |
| Body | multipart: file?, text?, process_id? |
| Delegates | `extractPdfText`, `extractImageFlowchart`, `insertDocument`, OpenAI |
| Pipeline | Ver [../lib/document-pipeline.md](../lib/document-pipeline.md) |

---

## POST /api/video-analysis

| Campo | Detalhe |
|-------|---------|
| RBAC | **admin, analista only** |
| Body | multipart `video` |
| Response | `{ analysis }` — steps, systems, flowchart |
