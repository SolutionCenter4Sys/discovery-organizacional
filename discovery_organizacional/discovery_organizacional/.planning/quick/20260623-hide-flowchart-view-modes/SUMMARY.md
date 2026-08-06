---
status: complete
---

# Quick Task: hide-flowchart-view-modes

Removido o segmented control Fluxo / Lanes / Mapa mental da tela AS-IS aprovada. O editor React Flow é sempre exibido em modo `flow`.

## Alterações

- `src/components/processes/flowchart/approved-view.tsx` — removidos ViewToggle, MindmapView, useFlowLanes e onAddLane

## Verificação

- `npm test` — suite existente
