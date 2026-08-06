---
phase: 49
plan: 01
status: complete
completed: 2026-07-10
---

# Summary 49-01: Painel operacional não-modal

## Done

- `ActionPropertyPanel` deixou de usar `Sheet` modal; agora é popover flutuante (`fixed`, z-55, 360px) no padrão de `NodeCommentPopover`
- Sem backdrop; Esc/X fecham; clique fora não fecha; drag no header
- Salvar mantém o painel aberto
- Troca de nó auto-salva o anterior via `buildOperationalPatch`
- Exclusão mútua com comentários (`onCloseComments` + fechar property ao abrir comments)
- Âncora via `getBoundingClientRect` do nó React Flow
- Helper puro em `src/lib/flowchart/build-operational-patch.ts` + testes Vitest

## Files

- `src/components/processes/flowchart/editor/action-property-panel.tsx`
- `src/components/processes/flowchart/editor/canvas.tsx`
- `src/components/processes/flowchart/editor/index.tsx`
- `src/components/processes/flowchart/approved-view.tsx`
- `src/lib/flowchart/build-operational-patch.ts`
- `src/lib/flowchart/build-operational-patch.test.ts`

## Deferred

- `SubprocessPropertyPanel` continua Sheet
