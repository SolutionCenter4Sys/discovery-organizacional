---
slug: hide-flowchart-view-modes
created: 2026-06-23
---

# Remover toggle Lanes / Mapa mental do fluxograma AS-IS

## Escopo

- Remover `ViewToggle` do header em `approved-view.tsx`
- Remover branch `MindmapView` — sempre renderizar `FlowchartEditor`
- Forçar `layoutMode="flow"`; remover `useFlowLanes` e `onAddLane` da tela aprovada

## Fora de escopo

- Apagar `view-toggle.tsx`, `mindmap-view.tsx`, APIs de lanes/view-mode — permanecem para reativação futura
- Alterar tipo `LayoutMode` ou coluna `layout_mode` no banco
