# Phase 14 Research — Interação Avançada de Edges

**Researched:** 2026-06-24  
**Phase:** 14 — Interação Avançada de Edges  
**Requirements:** EDGE-08, EDGE-09, EDGE-10  
**Depends on:** Phases 12 (labelOffset scaffold SCHM-04), 13 (handles — sem EDGE-10)

---

## Phase Goal (from ROADMAP)

Personalização de linhas e rótulos sem obstruir o diagrama; feedback visual claro ao interagir.

**Success criteria:**
1. Duplo-clique na edge abre toolbar; analista arrasta toolbar para posição livre no canvas
2. Hover no rótulo + drag reposiciona label ao longo do path; offset persiste após autosave/reload
3. Hover na edge muda cor/espessura levemente; clique seleciona com highlight distinto de hover

---

## Estado atual do código

| Área | Arquivo | Gap |
|------|---------|-----|
| Edge custom | `editable-edge.tsx` | Sem hover/selected visual; toolbar fixa abaixo do label |
| Toolbar open | `canvas.tsx` | `edgeToolbarId` + `__toolbarOpen` injetado só na renderização |
| Duplo-clique | `canvas.tsx` ~1284 | `onEdgeDoubleClick` → `setEdgeToolbarId` (EDGE-07 OK) |
| Label position | `editable-edge.tsx` | Usa `labelX/labelY` do path builder; sem drag |
| Serialization | `reactflow-serialization.ts` | `stripUiEphemeralFields` remove `__*`; `labelOffset` scaffold previsto Phase 12 |
| Tipos | `flowchart.ts` | `labelOffset` ainda ausente no repo (Phase 12 em execução) |

---

## EDGE-10 — Hover e seleção

### Abordagem recomendada

1. Estado local `isHovered` em `EditableEdgeImpl` via `onPointerEnter`/`onPointerLeave` no grupo de interação (não no label/toolbar).
2. `BaseEdge` recebe `style` mesclado: base (`style` prop) → hover (+1px stroke, cor `--flow-edge-hover`) → selected (accent `--flow-edge-selected`, strokeWidth maior).
3. `selected` já vem de `EdgeProps` (React Flow 1 clique). Garantir que hover **não** imita selected (cores distintas em `globals.css`).
4. Manter `interactionWidth={20}` no `BaseEdge` para hit area ampla.

### Pitfalls

| Pitfall | Mitigação |
|---------|-----------|
| Hover no label dispara hover na edge | `stopPropagation` no label container; edge path hover separado |
| Selected + hover simultâneos | Prioridade visual: `selected` > `hover` na função `mergeEdgeVisualStyle` |
| Exception edges (dash) | Preservar `strokeDasharray` em todos os estados |

---

## EDGE-08 — Toolbar arrastável

### Abordagem recomendada

1. Extrair toolbar para `edge-toolbar.tsx` com handle de drag (ícone grip ou barra superior).
2. Posição: **flow space** via `screenToFlowPosition` (discretion CONTEXT) — offset `{dx, dy}` relativo ao anchor `(labelX, labelY)`.
3. Estado: `Record<string, { dx: number; dy: number }>` em `canvas.tsx` keyed por `edgeId` — **não** entra no autosave (UX de sessão; CONTEXT permite persist opcional). Reset ao fechar toolbar ou trocar edge.
4. Render em `EdgeLabelRenderer` separado do label stack: `transform: translate(-50%,0) translate(${anchor.x + dx}px, ${anchor.y + dy}px)`.
5. EDGE-07 invariante: toolbar só com duplo-clique — não abrir no hover.

### Pitfalls

| Pitfall | Mitigação |
|---------|-----------|
| Drag move o canvas (pan) | `nodrag nopan` + `onPointerDown stopPropagation` no toolbar |
| Toolbar cobre control points | z-index toolbar < control handles (z 6) ou offset default para baixo-direita |

---

## EDGE-09 — Label ao longo do path

### Abordagem recomendada

1. **Scaffold `labelOffset`**: se Phase 12 não entregou, implementar em `flowchart.ts` + `migrate-reactflow-json.ts` + `reactflow-serialization.ts` conforme spec `12-02-PLAN.md` (top-level `{ x, y }` flow coords).
2. Lib pura `edge-label-position.ts`:
   - `resolveLabelPosition(defaultX, defaultY, labelOffset?)` → coordenadas finais
   - `projectPointOntoPath(pathD, flowX, flowY)` → `{ x, y, t }` usando `SVGPathElement.getPointAtLength` no client
   - `positionAtPathLength(pathEl, t)` para drag contínuo
3. Drag: hover no rótulo mostra `cursor: grab`; `pointerdown` no label inicia drag; `pointermove` projeta ponto no path; `pointerup` chama `setEdgeLabelOffset(id, { x, y })`.
4. `EditorActions.setEdgeLabelOffset` + `canvas.tsx` `setEdges` promove `labelOffset` top-level (padrão `controlPoints`).
5. Default: sem `labelOffset` → midpoint do path (`labelX/labelY` existente).

### Pitfalls

| Pitfall | Mitigação |
|---------|-----------|
| Path muda após drag (CP edit) | Label usa offset salvo em flow coords; aceitável — analista reajusta |
| Vitest sem DOM para SVG path | Testes unitários em `resolveLabelPosition` + round-trip serialization; projeção DOM em checkpoint manual |
| Double-click label abre editor | `pointerdown` drag threshold > 4px antes de considerar drag vs click |

---

## Architectural Responsibility Map

| Tier | Módulo | Responsabilidade Phase 14 |
|------|--------|---------------------------|
| Lib pura | `edge-label-position.ts` | Resolver posição label + helpers de projeção |
| Lib pura | `edge-visual-styles.ts` | Merge hover/selected/base stroke styles |
| UI | `editable-edge.tsx` | BaseEdge styles, label drag, import toolbar |
| UI | `edge-toolbar.tsx` | Toolbar draggable extraída |
| UI | `canvas.tsx` | `edgeToolbarOffsets` state, `setEdgeLabelOffset`, `onEdgeDoubleClick` |
| UI | `editor-actions-context.tsx` | `setEdgeLabelOffset` no contrato |
| Types | `flowchart.ts` | `labelOffset?: { x: number; y: number }` |
| Lib | `reactflow-serialization.ts` | Round-trip `labelOffset` (se Phase 12 pendente) |
| CSS | `globals.css` | Tokens `--flow-edge-hover`, `--flow-edge-selected` |

---

## Validation Architecture

| Dimensão | Cobertura | Artefato |
|----------|-----------|----------|
| Hover/selected styles | Vitest unit | `edge-visual-styles.test.ts` |
| Label position resolver | Vitest unit | `edge-label-position.test.ts` |
| labelOffset round-trip | Vitest unit | `reactflow-serialization.test.ts` (extend) |
| Toolbar drag | grep + manual | `edge-toolbar.tsx` data-testid |
| E2E humano | Manual | UAT itens 4–6 |

**Comando verificação fase:**
`npm test -- src/lib/flowchart/edge-visual-styles.test.ts src/lib/flowchart/edge-label-position.test.ts src/lib/flowchart/reactflow-serialization.test.ts`

---

## Package Legitimacy Audit

Nenhum pacote novo — `@xyflow/react` e Vitest já presentes.

---

## Wave / File Ownership

`editable-edge.tsx` é tocado por EDGE-10, EDGE-08 e EDGE-09. Execução sequencial por wave evita conflitos:

| Wave | Plan | Arquivos exclusivos primários |
|------|------|-------------------------------|
| 1 | 14-01 | `edge-visual-styles.ts`, `globals.css`, `editable-edge.tsx` (styles) |
| 2 | 14-02 | `edge-toolbar.tsx`, `canvas.tsx` (toolbar offsets) |
| 3 | 14-03 | `edge-label-position.ts`, serialization, `editable-edge.tsx` (label drag) |

---

## Out of Scope

- EDGE-07 (duplo-clique abre toolbar) — já entregue Phase 7
- EDGE-10 em handles de nó — Phase 13
- Persistência de posição da toolbar entre reloads (opcional per CONTEXT)

---

*Phase: 14-intera-o-avan-ada-de-edges*
