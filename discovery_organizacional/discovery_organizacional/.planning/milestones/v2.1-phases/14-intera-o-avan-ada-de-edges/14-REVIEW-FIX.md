---
phase: 14-intera-o-avan-ada-de-edges
fixed_at: 2026-06-24T16:30:00Z
review_path: .planning/phases/14-intera-o-avan-ada-de-edges/14-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 14: Code Review Fix Report

**Fixed at:** 2026-06-24T16:30:00Z
**Source review:** `.planning/phases/14-intera-o-avan-ada-de-edges/14-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 4
- Fixed: 4
- Skipped: 0

## Fixed Issues

### CR-01: labelOffset salvo em path diferente do path renderizado após desseleção

**Files modified:** `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx`
**Commit:** e3dd9f51e
**Applied fix:** Extraído `buildEdgePathFromControlPoints` e path canônico (`canonicalPath`) que usa apenas CPs persistidos ou modo `custom` — nunca CPs default de seleção. Drag e `resolveLabelPosition` usam o path canônico; render mantém path de edição quando selecionado.

### WR-01: labelOffset absoluto não acompanha movimento de nós

**Files modified:** `src/lib/flowchart/edge-label-position.ts`, `editable-edge.tsx` (call site no commit CR-01)
**Commit:** 0ec8ba701
**Applied fix:** `resolveLabelPosition` aceita `pathD` opcional e re-projeta `labelOffset` no path atual via `projectPointOntoPath`, mantendo o rótulo na linha quando endpoints mudam.

### WR-02: edgeToolbarOffsets não é limpo ao excluir edge

**Files modified:** `src/components/processes/flowchart/editor/canvas.tsx`
**Commit:** e65c3f2cd
**Applied fix:** `removeEdge` agora remove offset órfão e fecha toolbar se a edge excluída estava aberta.

### IN-01: setState síncrono durante render no sync de label externo

**Files modified:** `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx`
**Commit:** e3dd9f51e (incluído no commit CR-01)
**Applied fix:** Removido sync durante render; `useEffect` com dep `[externalLabel]` atualiza `draft`.

## Skipped Issues

None.

---

_Fixed: 2026-06-24T16:30:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
