---
phase: 08-visual-alinhamento-profissional
plan: 03
subsystem: ui
tags: [wysiwyg, node-resizer, accessibility]

requires:
  - phase: 07-funda-o-do-editor-interativo
    provides: canEditNodeLabel multi-select guard
provides:
  - Label edit WYSIWYG com textBlockStyle compartilhado
  - onPaste text/plain only (ASVS L1)
  - NodeResizer 6px neutro + hit area 44px
affects: []

tech-stack:
  added: []
  patterns: ["input single-line WYSIWYG", "flow-node-resizer-handle ::after hit area"]

key-files:
  modified:
    - src/components/processes/flowchart/editor/node-types/node-frame.tsx
    - src/app/globals.css

key-decisions:
  - "Manter input single-line (não contentEditable) conforme UI-SPEC §4"
  - "commit() lê inputRef.current.value — sem innerHTML"

requirements-completed: [EDIT-01, EDIT-03]

duration: 10min
completed: 2026-06-23
---

# Phase 8 Plan 03: WYSIWYG Label + Resize Summary

**Edição inline sem chrome fantasma e handles de resize discretos 6×6px com área de toque 44px.**

## Performance

- **Duration:** 10 min
- **Tasks:** 2

## Accomplishments

- Modo edição: `<input>` com spread de `textBlockStyle`, sem border/padding extra
- `onPaste`: preventDefault + apenas text/plain no caret
- NodeResizer: 6px repouso neutro, accent no hover via `.flow-node-resizer-handle:hover`

## Task Commits

1. **Task 1: WYSIWYG** - `014560b50` (feat, entregue em 07-03 — overlap planejado)
2. **Task 2: NodeResizer** - `014560b50` (feat)

## Deviations from Plan

**1. Commit label 07-03**
- node-frame e globals.css commitados em `014560b50` durante wave 07-03 (overlap canvas); funcionalidade Phase 8 verificada.

## Self-Check: PASSED
