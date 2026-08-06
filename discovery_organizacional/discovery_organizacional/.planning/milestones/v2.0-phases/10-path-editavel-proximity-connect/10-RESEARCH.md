# Phase 10 Research — Path Editável + Proximity Connect

**Researched:** 2026-06-23  
**Phase:** 10 — Path Editável + Proximity Connect  
**Requirements:** EDGE-06, CONN-02  
**Depends on:** Phases 8 (edge types step/markers), 9 (reconnectable edges, schema round-trip)

---

## Phase Goal (from ROADMAP)

Analistas redirecionam traçados de edges arrastando pontos de controle e conectam nós soltos por aproximação sem arrastar handles.

**Success criteria:**
1. Analista arrasta pontos de controle visíveis em edge Bezier ou Step para redirecionar o traçado sem deletar/recriar a conexão
2. Ao soltar um nó próximo de outro, aparece preview temporário; ao confirmar (soltar), a edge é criada automaticamente

---

## Current Codebase State (v1.x baseline)

| Área | Arquivo | Estado |
|------|---------|--------|
| Edge render | `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` | `getBezierPath` / `getSmoothStepPath` / `getStraightPath` — sem control points customizados |
| Edge actions | `src/components/processes/flowchart/editor/editor-actions-context.tsx` | `changeEdgeType`, `setEdgeLabel` — **sem** `setEdgeControlPoints` |
| Canvas drag | `src/components/processes/flowchart/editor/canvas.tsx` | `onNodeDragStop={handleNodeDragStop}` — sem proximity |
| Tipos | `src/types/flowchart.ts` | `FlowEdgeData` sem `controlPoints`; `ReactFlowEdgeType` sem `step`/`catmullrom` |
| Path math | `src/lib/flowchart/` | **Não existe** `edge-paths.ts` |

**Pré-requisitos das Phases 8–9 (assumidos na execução):**
- `FlowEdgeData.controlPoints?: Array<{ x: number; y: number }>` (SCHM-01, Phase 7)
- Tipos `step` e opcionalmente `catmullrom` no union (EDGE-04, Phase 8)
- `EditableEdge` com toolbar só em `selected` (EDGE-07, Phase 8)
- Reconnect via `onReconnect` / handles (EDGE-01, Phase 9)
- Handles em 4 lados + `ConnectionMode.Loose` (CONN-01, Phase 7)

---

## EDGE-06: Path Editável (OSS, sem React Flow Pro)

### Abordagem recomendada

React Flow Pro oferece editable edges; **fora de escopo**. Implementação OSS em 2 camadas:

1. **Lib pura** (`src/lib/flowchart/edge-paths.ts`):
   - `computeDefaultControlPoints(source, target, type)` — pontos iniciais quando `controlPoints` ausente
   - `buildBezierPathWithControls(...)` — path SVG `d` usando CP1/CP2 customizados (não só endpoints)
   - `buildStepPathWithWaypoints(...)` — segmentos ortogonais com waypoints intermediários arrastáveis
   - `buildCatmullRomPath(points)` — via `d3-shape` `line().curve(curveCatmullRom)` (já em node_modules transitivo)

2. **UI** (`EditableEdge`):
   - Quando `selected === true` e `type ∈ { bezier, step, catmullrom }`, renderizar `<circle>` handles via `EdgeLabelRenderer` (padrão React Flow examples)
   - `onMouseDown` → drag em coordenadas flow (`useReactFlow().screenToFlowPosition`)
   - Persistir via `actions.setEdgeControlPoints(edgeId, points)` → atualiza `edges` state → autosave

### Persistência

```typescript
// FlowEdgeData (Phase 7 schema v2)
controlPoints?: Array<{ x: number; y: number }>;
edgePathMode?: "default" | "custom"; // opcional — custom quando usuário arrastou
```

Round-trip: `reactFlowToMermaid` pode ignorar control points (derivado); `graphToReactFlow` preserva se presente no import (Phase 9).

### Referências OSS

- [React Flow — Editable Edge example](https://reactflow.dev/examples/edges/editable-edge) — padrão de SVG control handles
- `@xyflow/react` exports: `getBezierPath`, `getSmoothStepPath` — usar como fallback quando sem custom CP
- `d3-shape` `curveCatmullRom` — catmull-rom estável (STACK.md HIGH confidence)

### Pitfalls

| Pitfall | Mitigação |
|---------|-----------|
| Control points em coordenadas screen vs flow | Sempre converter com `screenToFlowPosition`; salvar em flow space |
| Drag de CP dispara pan do canvas | `className="nodrag nopan"` nos handles; `stopPropagation` |
| Undo/redo não captura CP drag | Phase 7 `useFlowHistory` deve incluir edge data changes (verificar integração) |
| Step path com 1 waypoint insuficiente | Default 1 waypoint no midpoint para step; Bezier default 2 CP |

---

## CONN-02: Proximity Connect

### Abordagem recomendada

Dois modos complementares (FEATURES.md + STACK.md):

**Modo A — Drag de nó (primary, ROADMAP success criterion):**
- `onNodeDrag`: calcular distância entre bounding box do nó arrastado e demais nós
- Threshold: **40px** (centro-a-centro ou borda mais próxima — usar distância entre rects)
- Estado `proximityTarget: { nodeId, handleSide } | null` → renderizar preview edge temporária
- `onNodeDragStop`: se `proximityTarget`, chamar `onConnect({ source, target, sourceHandle?, targetHandle? })` com direção heurística (lado mais próximo)

**Modo B — Connection drag abort (secondary, STACK.md):**
- `onConnectEnd`: se `event.target` não é handle, snap ao nó mais próximo do cursor
- Complementa modo A; implementar no mesmo hook

### Hook design

```typescript
// src/hooks/use-proximity-connect.ts (~80–120 linhas)
interface ProximityState {
  targetNodeId: string | null;
  previewConnection: Connection | null;
}

function useProximityConnect(options: {
  nodes: Node[];
  onConnect: (c: Connection) => void;
  thresholdPx?: number; // default 40
  enabled?: boolean;
}): {
  onNodeDrag: NodeDragHandler;
  onNodeDragStop: NodeDragHandler;
  onConnectEnd: OnConnectEnd;
  proximityTarget: ProximityState;
}
```

### Preview visual

Componente `ProximityConnectPreview` como filho de `<ReactFlow>`:
- Edge fantasma (`opacity: 0.5`, `animated: false`) entre nó arrastado e target
- Anel/highlight no nó alvo (`data-proximity-target`)
- Cancelar preview se `Escape` ou drag para longe

### Pré-requisitos

- **CONN-01** (Phase 7): handles Top/Bottom + `connectionMode="loose"` — sem isso proximity cria edges só L/R
- Evitar duplicata: checar `getOutgoers`/`getIncomers` ou edge existente mesmo par+handles antes de `onConnect`

---

## Validation Architecture

| Behavior | Test type | Command |
|----------|-----------|---------|
| Bezier path com CP customizado | unit | `npm test -- edge-paths` |
| Step waypoints | unit | `npm test -- edge-paths` |
| Catmull-Rom path string | unit | `npm test -- edge-paths` |
| Proximity find closest node | unit | `npm test -- use-proximity-connect` |
| setEdgeControlPoints persiste | unit/integration | grep + test editor-actions mock |
| Preview + connect on drag stop | manual | checkpoint human-verify |

Framework: **Vitest 3** (`npm test`), environment node.

---

## Recommended Plan Split

| Plan | Wave | Escopo | REQ |
|------|------|--------|-----|
| 10-01 | 1 | `edge-paths.ts` + testes Vitest | EDGE-06 (foundation) |
| 10-02 | 2 | Control point handles em `EditableEdge` + `setEdgeControlPoints` | EDGE-06 (UI) |
| 10-03 | 2 | `use-proximity-connect` + preview + canvas wiring | CONN-02 |

Plans 10-02 e 10-03 podem executar em paralelo (wave 2) — arquivos distintos exceto `canvas.tsx` só no 10-03.

---

## Files to Create/Modify

| File | Action |
|------|--------|
| `src/lib/flowchart/edge-paths.ts` | CREATE |
| `src/lib/flowchart/edge-paths.test.ts` | CREATE |
| `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx` | MODIFY |
| `src/components/processes/flowchart/editor/editor-actions-context.tsx` | MODIFY |
| `src/components/processes/flowchart/editor/canvas.tsx` | MODIFY (10-03) |
| `src/hooks/use-proximity-connect.ts` | CREATE |
| `src/hooks/use-proximity-connect.test.ts` | CREATE |
| `src/components/processes/flowchart/editor/proximity-connect-preview.tsx` | CREATE |

---

## RESEARCH COMPLETE

Confidence: **HIGH** for lib/hook approach; **MEDIUM** for Catmull-Rom UX polish (defer refinements to execution deviations).
