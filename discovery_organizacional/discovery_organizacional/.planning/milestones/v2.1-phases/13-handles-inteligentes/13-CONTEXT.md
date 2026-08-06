# Phase 13: Handles Inteligentes - Context

**Gathered:** 2026-06-24
**Status:** Ready for planning
**Mode:** Auto-generated (parallel planning while Phase 12 executes — ROADMAP spec accepted)

<domain>
## Phase Boundary

Canvas limpo com pontos de conexão discretos que aparecem só quando o analista precisa conectar. CONN-04 (hover-only + linger) e CONN-05 (alinhamento losango/formas).

</domain>

<decisions>
## Implementation Decisions

### Hover-only handles (CONN-04)
- **D-01:** Handles ocultos em repouso (`showHandles` default false no node-frame); aparecem no `mouseenter` do card; linger zone ampliada; delay ~150–200ms ao sair; cancelar hide se pointer entra no handle ou inicia drag de conexão; não misturar EDGE-10 (Phase 14)

### Posicionamento por shape (CONN-05)
- **D-02:** Losango (decision): handles nos 4 vértices cardinais do losango visível (clipPath), não no bounding box; parallelogram/circle: posição coerente após resize; manter 8 handle IDs existentes; `ConnectionMode.Loose` inalterado

### Claude's Discretion
- CSS em `globals.css` vs inline no `node-frame.tsx` — seguir padrão Phase 8
- Prop drilling `showHandles` via React Flow node data ou contexto local no canvas

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `node-frame.tsx` — `showHandles` prop já existe (default true hoje); 8 Handles RF
- `globals.css` — tokens `--flow-node-*`, estilos de handle
- `canvas.tsx` — estado de hover pode viver aqui ou em hook dedicado

### Established Patterns
- Node types via `NODE_TYPES` registry
- Decision node usa clipPath losango (Phase 8)

### Integration Points
- Depende de Phase 12 (multi-edge) mas planning pode antecipar; execução após 12

</code_context>

<specifics>
## Specific Ideas

UAT itens 1–2: handles sempre visíveis e desalinhados no losango.

</specifics>

<deferred>
## Deferred Ideas

- EDGE-10 hover/seleção de edge → Phase 14

</deferred>
