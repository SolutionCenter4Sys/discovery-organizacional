# Phase 14: Interação Avançada de Edges - Context

**Gathered:** 2026-06-24
**Status:** Ready for planning
**Mode:** Auto-generated (parallel planning while Phase 12 executes — ROADMAP spec accepted)

<domain>
## Phase Boundary

Personalização de linhas e rótulos sem obstruir o diagrama; feedback visual claro. EDGE-08 (toolbar draggable), EDGE-09 (label drag + labelOffset persist), EDGE-10 (hover/seleção).

</domain>

<decisions>
## Implementation Decisions

### EDGE-10 — Hover e seleção
- Hover na edge: cor/espessura levemente alteradas (não confundir com selected)
- Clique simples: highlight de seleção distinto do hover
- Implementar em `editable-edge.tsx` / `BaseEdge`

### EDGE-08 — Toolbar arrastável
- Duplo-clique abre toolbar (EDGE-07 mantido — não abrir no hover)
- Toolbar arrastável no canvas; posição em `edge.data.uiToolbarOffset` ou estado local com persist opcional
- Strip campos UI efêmeros no autosave se não persistir (padrão `__*` / ui-only)

### EDGE-09 — Label ao longo do path
- Hover no rótulo + drag reposiciona label ao longo do path
- `labelOffset` no schema v2 (opcional, default centro do segmento) — scaffold pode vir da Phase 12
- Persistir via autosave/reload; testes migrate + serialization

### Claude's Discretion
- Wave 1 paralelo: 14-01 (styles) e 14-02 (toolbar) em arquivos distintos
- Coordenadas de toolbar: flow space vs screen space

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `editable-edge.tsx` — edge customizada, toolbar, control points
- `canvas.tsx` — `onEdgeDoubleClick`, `edgeToolbarId` state
- `reactflow-edge-serialization.ts` — campos v2 de edge

### Established Patterns
- `stripUiEphemeralFields` antes de persistir
- Toolbar só duplo-clique (Phase 7)

### Integration Points
- Depende Phases 12–13 para execução; planning antecipado OK

</code_context>

<specifics>
## Specific Ideas

UAT itens 4–6: toolbar fixa, label fixo, sem feedback hover/seleção.

</specifics>

<deferred>
## Deferred Ideas

None — escopo fechado no ROADMAP.

</deferred>
