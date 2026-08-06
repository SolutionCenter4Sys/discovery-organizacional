# API — Fluxograma AS-IS

**Última revisão:** 2026-06-22  
**Fontes:** `src/app/api/processes/[id]/flowchart/**`

Todas: proxy + **`admin`, `analista`**. Ver invariantes em [../components/flowchart-ui.md](../components/flowchart-ui.md).

---

## Core / persistência

| Método | Path | Delegates | Erros notáveis |
|--------|------|-----------|----------------|
| GET | `.../flowchart` | `getCurrentFlowchart` | |
| POST | `.../start-blank` | `appendFlowchartVersion` vazia | 201 se criou |
| PUT | `.../reactflow` | `reactFlowToMermaid`, `updateActiveFlowchart` | **409** stale generation |
| POST | `.../publish` | `appendFlowchartVersion`, `promoteProcessToMapped` | note ≥10 chars |
| GET/PUT | `.../draft` | draft CRUD | |

---

## Pipeline IA (opcional)

| Método | Path | Agent / Query | Pré-condição |
|--------|------|---------------|--------------|
| POST | `.../validate-input` | Agents 1+2 | — |
| POST | `.../review` | Agent 3 | coherent/reviewing |
| POST | `.../approve` | Agent 5 | reviewing + review_form |
| GET/POST | `.../chat` | Agent 4 approver | approved + mermaid |

---

## Editor

| Método | Path | Função |
|--------|------|--------|
| POST | `.../layout` | `applyDagreLayout` |
| POST | `.../migrate` | `mermaidToReactFlow` — 422 se falhar |
| PATCH | `.../fields` | Metadados consolidated |
| PATCH | `.../view-mode` | flow / swimlane / mindmap |
| GET | `.../export` | ?format=mmd\|md |

---

## Versionamento

GET `.../versions`, GET `.../versions/[version]`

---

## Lanes e comentários

CRUD em `.../lanes`, `.../lanes/[laneId]`, `.../comments`, `.../comments/[commentId]`

---

## Import

| Método | Path | Ver |
|--------|------|-----|
| POST | `.../import-miro` | Miro frame → nova versão |
| POST | `.../upload-document` | [import-visual.md](import-visual.md) |
| POST | `.../upload-document/apply` | [import-visual.md](import-visual.md) |
