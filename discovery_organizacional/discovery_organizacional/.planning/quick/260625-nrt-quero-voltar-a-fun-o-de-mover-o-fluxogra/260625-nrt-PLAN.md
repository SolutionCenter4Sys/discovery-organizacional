---
status: ready
---

# Quick Task 260625-nrt: Pan por scroll com botão do meio

## Objetivo

Restaurar navegação do fluxograma via scroll wheel **somente** com botão do meio (mouse3) pressionado. Scroll normal sobre o canvas continua rolando a página.

## Tasks

### Task 1: Wheel pan gated em middle-click

**files:** `src/components/processes/flowchart/editor/canvas.tsx`

**action:**
- Listener nativo `wheel` com `{ passive: false }` no wrapper do canvas
- Panear via `getViewport`/`setViewport` quando `(event.buttons & 4) === 4`
- Classe `is-middle-panning` durante scroll-pan (cursor grabbing)
- Manter `panOnScroll={false}`, `zoomOnScroll={false}`, `preventScrolling={false}`

**verify:** `npm test -- canvas` (se existir) + lint

**done:** Scroll sem middle → página rola; middle + scroll → canvas pan com cursor grabbing
