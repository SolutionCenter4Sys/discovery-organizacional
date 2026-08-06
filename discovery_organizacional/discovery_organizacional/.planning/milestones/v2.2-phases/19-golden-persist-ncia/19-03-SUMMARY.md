---
phase: 19-golden-persist-ncia
plan: 03
subsystem: import-persist
tags: [flow_node_comments, annotations, lay-03, ux-01, ux-02]
requires: [16-01, 18-03]
provides: [persist-annotations, route-annotation-pass-through]
affects: [from-import route, apply route]
tech-stack:
  added: []
  patterns: [attachToNodeId === rf node id invariant]
key-files:
  created: []
  modified: [src/lib/import/persist-visual-import.ts, src/lib/import/persist-visual-import.test.ts, src/app/api/processes/from-import/route.ts, src/app/api/processes/[id]/flowchart/upload-document/apply/route.ts]
decisions:
  - mapAnnotationKindToCommentType usa default nota para contextual e kinds desconhecidos
metrics:
  duration: 10min
  completed: 2026-06-25
---

# Phase 19 Plan 03: Persistência Comentários Import Summary

**persistVisualImport grava flow_node_comments por annotation; rotas repassam annotations**

## One-liner

Comentários importados persistidos via `createFlowComment` após `appendFlowchartVersion`, com warnings UX-02 para anotações sem nó pai.

## Tasks Completed

| Task | Commit | Status |
|------|--------|--------|
| persistVisualImport + testes | d0f7161 | ✅ |
| Rotas apply + from-import | d0f7161 | ✅ |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] importMeta duplicado no destructuring**
- **Found during:** Task 1
- **Issue:** Syntax error — `importMeta` declarado duas vezes
- **Fix:** Removida duplicata no destructuring
- **Commit:** d0f7161

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: auth | apply/route.ts, from-import/route.ts | requireAuth mantido; annotations repassadas após auth |

## Self-Check: PASSED

- FOUND: src/lib/import/persist-visual-import.ts (createFlowComment)
- FOUND: d0f716159
