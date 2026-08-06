---
status: partial
phase: 07-funda-o-do-editor-interativo
source: [07-VERIFICATION.md]
started: 2026-06-23T19:52:00Z
updated: 2026-06-23T19:52:00Z
---

## Current Test

Pan RMB no canvas — arrastar com botão direito move viewport sem abrir menu de contexto

## Tests

### 1. Pan RMB no pane vazio
expected: Viewport move; cursor muda para grabbing; menu de contexto NÃO abre durante o drag
result: [pending]

### 2. Scroll wheel sobre o canvas
expected: Página rola normalmente; zoom do fluxograma não muda
result: [pending]

### 3. Cursor grab/grabbing durante pan
expected: Classe CSS `.is-panning` ou `.is-middle-panning` visível durante arraste
result: [pending]

### 4. Hover sobre edge
expected: Toolbar de edge (data-testid `edge-toolbar-*`) NÃO aparece
result: [pending]

### 5. Duplo-clique em edge
expected: Toolbar de edge abre com controles de tipo/marker
result: [pending]

### 6. Multi-select 2+ nós + duplo-clique no label
expected: Edição inline NÃO abre (canEditNodeLabel bloqueia)
result: [pending]

## Summary

total: 6
passed: 0
issues: 0
pending: 6
skipped: 0
blocked: 0

## Gaps
