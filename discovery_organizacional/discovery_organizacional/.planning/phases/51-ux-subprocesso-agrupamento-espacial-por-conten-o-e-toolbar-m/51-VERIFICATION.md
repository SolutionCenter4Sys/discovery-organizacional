---
status: human_needed
phase: 51
score: 4/4
---

# Phase 51 — VERIFICATION

## Must-haves

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Drop do subprocesso reparenta/unparenta por centro | passed | `syncSubflowMembership` + wire em `handleNodeDragStopFlow` |
| 2 | Card in/out no drop | passed | fluxo existente `findSubflowParentAt` + sem `extent` |
| 3 | Sem extent; filhos acompanham pai | passed | `assignParentAtPoint` sem extent; RF parentId |
| 4 | Toolbar maior + hint | passed | `h-9 w-9`, `h-4`, offset 12, novo texto |

## Automated

- `npm test -- src/lib/flowchart/subflow-utils.test.ts` → 8 passed

## human_verification

1. No editor: criar 2 ações + 1 subprocesso; arrastar o box sob as ações → soltar → cards viram filhos
2. Arrastar o box para longe → soltar → cards saem do grupo
3. Arrastar um card para fora do box → solta parent; arrastar de volta → reparenta
4. Selecionar subprocesso: toolbar (lápis/link) visivelmente maior
