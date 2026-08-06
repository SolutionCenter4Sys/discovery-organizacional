# API — Import Visual

**Última revisão:** 2026-06-22  
**Fontes:** `upload-document/route.ts`, `upload-document/apply/route.ts`, `from-import/route.ts`

Pipeline: detect → extract → `ImportGraph` → validate → `graphToReactFlow` → `reactFlowToMermaid` → persist.

Ver [../lib/import/overview-and-engine.md](../lib/import/overview-and-engine.md).

---

## POST .../flowchart/upload-document

| Campo | Detalhe |
|-------|---------|
| RBAC | admin, analista |
| Body | multipart `file` |
| Delegates | `runImport` |
| Semântico | Persiste `documents.extracted_text` → `{ ok, file_name, length }` |
| Visual | Preview **sem persistir**: `{ preview, flowchart, importGraph, importMeta, warnings }` |
| Erros | 422 `{ error, code, details }` |
| maxDuration | 60s |

## POST .../flowchart/upload-document/apply

| Campo | Detalhe |
|-------|---------|
| Body | `{ importGraph, fileName, importMeta }` |
| Delegates | `validateTopology`, `graphToReactFlow`, `persistVisualImport` |
| Erros | 422 `TOPOLOGY_INVALID` |
| Response | 201 `{ ok, flowchart, warnings, importMeta }` |

## POST /api/processes/from-import

Criação + import inline (sem preview/apply separado). Query `?processId=` para processo existente.

Miro: `POST .../import-miro` — adapter `miro-to-graph` → normalizer compartilhado.
