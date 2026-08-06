# Phase 13 Research — Handles Inteligentes

**Researched:** 2026-06-24  
**Phase:** 13 — Handles Inteligentes  
**Requirements:** CONN-04, CONN-05  
**Depends on:** Phase 12 (multi-edge; execução após 12, planning antecipado OK)

---

## Phase Goal (from ROADMAP)

Canvas limpo com pontos de conexão discretos que aparecem só quando o analista precisa conectar.

**Success criteria:**
1. Handles ocultos em repouso; aparecem no mouseenter com delay/tolerância ao sair; não somem ao iniciar drag para handle
2. Nó decisão (losango): handles nos 4 pontos cardinais do losango visível
3. Paralelogram/circle mantêm coerência visual após resize

---

## CONN-04: Hover-only + Linger

### Estado atual

| Local | Comportamento |
|-------|---------------|
| `node-frame.tsx` | `showHandles` prop existe, **default `true`** — handles sempre visíveis |
| `globals.css` | Sem estilos `.react-flow__handle` customizados; apenas resizer hit area |
| `canvas.tsx` | Sem `onConnectStart`/`onConnectEnd`; sem estado de hover de nó |

### Abordagem recomendada

1. **Lib pura** `src/lib/flowchart/handle-visibility.ts` — máquina de estados: `hidden | visible | pinning` com transições `pointerEnter`, `pointerLeave`, `connectionDragStart`, `connectionDragEnd`. Delay hide **175ms** (meio do range 150–200ms do CONTEXT). `connectionDragStart` cancela timer de hide e mantém `visible`.

2. **Hook** `src/hooks/use-node-handle-visibility.ts` — encapsula lib + refs de timeout; expõe `{ showHandles, onNodePointerEnter, onNodePointerLeave, onHandlePointerEnter }`.

3. **Canvas** — registrar `onConnectStart` / `onConnectEnd` no `<ReactFlow>` para chamar `pinHandlesForNode(nodeId)` / `releasePin` no hook compartilhado via `EditorActionsContext` ou contexto dedicado `HandleVisibilityContext` (preferir contexto leve no editor, não poluir `node.data`).

4. **node-frame.tsx** — default `showHandles = false`; usar contexto/hook por `id` do nó. Wrapper externo (já existe, linha ~441) recebe `onMouseEnter`/`onMouseLeave` + classe `flow-node--handles-visible` quando ativo.

5. **CSS** (`globals.css`, padrão Phase 8):
   - Repouso: `.react-flow__handle { opacity: 0; pointer-events: none; transition: opacity 120ms ease; }`
   - Visível: `.flow-node--handles-visible .react-flow__handle { opacity: 1; pointer-events: all; }`
   - Linger zone: `.flow-node-hover-zone::after { content: ""; position: absolute; inset: -12px; }` no wrapper externo (análogo `flow-node-resizer-handle::after`)

### Pitfalls

| Pitfall | Mitigação |
|---------|-----------|
| Handles somem ao mover cursor do card para o handle | Linger zone `inset: -12px` + `onHandlePointerEnter` cancela hide |
| Handles somem durante drag de conexão | `onConnectStart` pin até `onConnectEnd` |
| Lane nodes mostram handles | `node.type === "lane"` — não aplicar hover (handles já ausentes) |
| EDGE-10 (hover de edge) | Fora de escopo — Phase 14 |

---

## CONN-05: Posicionamento por Shape

### Estado atual

Handles usam `position={Position.Top|Right|Bottom|Left}` sem `style` custom — alinhados ao **bounding box**, não ao clipPath do losango/paralelogram.

### clipPath canônicos (`shapeMetaFor` em node-frame.tsx)

| Shape | clipPath / forma |
|-------|------------------|
| diamond | `polygon(50% 0, 100% 50%, 50% 100%, 0 50%)` |
| parallelogram | `polygon(10% 0, 100% 0, 90% 100%, 0 100%)` |
| circle | `borderRadius: 9999` — cardinal no bbox ≈ borda visual |
| rect/card | bbox — posição default RF OK |

### Abordagem recomendada

1. **Lib pura** `src/lib/flowchart/node-handle-positions.ts`:
   - `type HandleSide = "top" | "right" | "bottom" | "left"`
   - `getHandleStyle(shape: Shape, side: HandleSide): { left: string; top: string; position: Position }`
   - Diamond: top `(50%, 0%)`, right `(100%, 50%)`, bottom `(50%, 100%)`, left `(0%, 50%)`
   - Parallelogram: midpoints das 4 arestas do polígono acima
   - Circle/rect/card: delegar para defaults RF (sem left/top override) OU explicitamente 50%/0% etc. para consistência pós-resize
   - Manter **8 handle IDs** inalterados: `top-t`, `top-s`, `right-t`, `right-s`, `bottom-t`, `bottom-s`, `left-t`, `left-s` — pares source/target no mesmo ponto (OK com `ConnectionMode.Loose`)

2. **node-frame.tsx** — mapear cada `<Handle>` para `style={{ ...getHandleStyle(shape, side), background: ... }}` com `position` do retorno.

3. **Testes Vitest** — assert coordenadas % para diamond e parallelogram; rect retorna undefined ou flag `useDefaultPosition`.

### Pitfalls

| Pitfall | Mitigação |
|---------|-----------|
| Resize altera proporções | Posições em % do wrapper (não px fixos) |
| Handles fora do clipPath visível | Usar vértices/midpoints do mesmo polígono do `shapeMetaFor` |
| Quebrar edges existentes | IDs de handle inalterados — só posição visual |

---

## Architectural Responsibility Map

| Tier | Módulo | Responsabilidade Phase 13 |
|------|--------|---------------------------|
| Lib pura | `handle-visibility.ts` | Máquina de estados hover/linger/pin |
| Lib pura | `node-handle-positions.ts` | Coordenadas % por shape |
| Hook | `use-node-handle-visibility.ts` | Timer + integração canvas |
| Context | `handle-visibility-context.tsx` | Pin durante connection drag |
| UI | `node-frame.tsx` | Handles condicionais + posição |
| UI | `canvas.tsx` | onConnectStart/End |
| CSS | `globals.css` | Opacity, linger, transition |

---

## Validation Architecture

| Dimensão | Cobertura | Artefato |
|----------|-----------|----------|
| Hover state machine | Vitest unit | `handle-visibility.test.ts` |
| Shape handle coords | Vitest unit | `node-handle-positions.test.ts` |
| CSS class wiring | Grep gate | `flow-node--handles-visible` em node-frame |
| Default hidden | Grep gate | `showHandles = false` em node-frame |
| Diamond alignment | Vitest + manual | coords 50%/0% etc. |
| E2E humano | Manual pós-exec | UAT itens 1–2 |

**Comando verificação fase:** `npm test -- src/lib/flowchart/handle-visibility.test.ts src/lib/flowchart/node-handle-positions.test.ts`

---

## Package Legitimacy Audit

Nenhum pacote novo — `@xyflow/react` já instalado; APIs `onConnectStart`, `Handle` style `left`/`top` documentadas.

---

## Out of Scope

- EDGE-10 hover/seleção de edge (Phase 14)
- Alterar `ConnectionMode.Loose`
- Novos handle IDs ou schema migrate

---

*Phase: 13-handles-inteligentes*
