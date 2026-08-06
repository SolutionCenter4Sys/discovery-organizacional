# API — Miro

**Última revisão:** 2026-06-23  
**Fontes:** `src/app/api/miro/**`, `src/lib/miro/*`

> **BETA desabilitada:** quando `MIRO_FEATURE_TEMPORARILY_DISABLED=true` (`src/lib/miro/feature.ts`), rotas operacionais retornam **503** com `{ disabled: true, beta: true }`. OAuth start/callback redirecionam para `/integrations/miro?error=disabled`.

Env: `MIRO_CLIENT_ID`, `MIRO_CLIENT_SECRET`, `MIRO_REDIRECT_URI`, `SESSION_SECRET` (state HMAC).

---

## OAuth

| Método | Path | Auth | Response |
|--------|------|------|----------|
| GET | `/api/miro/auth/start` | admin, analista | 302 redirect Miro |
| GET | `/api/miro/auth/callback` | **Público** | Redirect `/integrations/miro?ok=1` ou `?error=` |

## Status e boards

| Método | Path | Delegates |
|--------|------|-----------|
| GET | `/api/miro/status` | configured + token válido |
| GET | `/api/miro/boards` | `MiroClient.listBoards` — 401 se não conectado |
| GET | `/api/miro/boards/[boardId]/frames` | `listFrames` |

Import de frame: `POST /api/processes/[id]/flowchart/import-miro` — ver [flowchart-endpoints.md](flowchart-endpoints.md).

Ver [../lib/miro-integration.md](../lib/miro-integration.md).
