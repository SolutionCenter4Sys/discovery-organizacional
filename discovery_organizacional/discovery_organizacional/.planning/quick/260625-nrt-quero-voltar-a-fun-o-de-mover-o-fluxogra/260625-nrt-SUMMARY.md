---
status: complete
---

# Quick Task 260625-nrt — Summary

## O que foi feito

Pan por scroll wheel restaurado no editor React Flow, **somente** com botão do meio (mouse3) pressionado.

## Mudanças

- `canvas.tsx`: listener nativo `wheel` (`passive: false`) no wrapper
- Detecta middle-click via `middleMouseHeldRef` + `event.buttons & 4`
- Pan via `getViewport`/`setViewport` com speed 0.8 (mesmo valor histórico de `panOnScrollSpeed`)
- Classe `is-middle-panning` durante scroll-pan (cursor grabbing em `globals.css`)
- Props RF inalteradas: `panOnScroll={false}`, `zoomOnScroll={false}`, `preventScrolling={false}`

## Comportamento

| Ação | Resultado |
|------|-----------|
| Scroll sobre canvas (sem middle) | Página rola normalmente |
| Middle pressionado + scroll | Canvas pan, cursor grabbing |
| Middle drag (existente) | Canvas pan, cursor grabbing |

## Verificação

- `eslint src/components/processes/flowchart/editor/canvas.tsx` — OK
- `vitest run canvas.fitview.test.tsx` — OK
