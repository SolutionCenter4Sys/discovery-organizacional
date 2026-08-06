---
phase: 14
slug: intera-o-avan-ada-de-edges
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-06-24
---

# Phase 14 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- src/lib/flowchart/edge-visual-styles.test.ts` |
| **Full suite command** | `npm test -- src/lib/flowchart/edge-visual-styles.test.ts src/lib/flowchart/edge-label-position.test.ts src/lib/flowchart/reactflow-serialization.test.ts src/lib/flowchart/migrate-reactflow-json.test.ts` |
| **Estimated runtime** | ~20 seconds |

---

## Sampling Rate

- **After every task commit:** Run quick run command for the plan's touched test files
- **After every plan wave:** Run full suite command above
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 14-01-01 | 01 | 1 | EDGE-10 | T-14-01 / accept | N/A — estilos visuais | unit | `npm test -- src/lib/flowchart/edge-visual-styles.test.ts` | ❌ W0 | ⬜ pending |
| 14-01-02 | 01 | 1 | EDGE-10 | — | N/A | lint + unit | `npm test -- src/lib/flowchart/edge-visual-styles.test.ts; npm run lint` | ✅ | ⬜ pending |
| 14-02-01 | 02 | 2 | EDGE-08 | T-14-02 / accept | Offsets __* não persistem | lint + grep | `npm run lint` | ❌ W0 | ⬜ pending |
| 14-02-02 | 02 | 2 | EDGE-08 | — | N/A | lint + grep | `npm run lint` | ✅ | ⬜ pending |
| 14-03-01 | 03 | 3 | EDGE-09 | T-14-03 / mitigate | migrate valida typeof | unit | `npm test -- src/lib/flowchart/edge-label-position.test.ts src/lib/flowchart/reactflow-serialization.test.ts` | ❌ W0 | ⬜ pending |
| 14-03-02 | 03 | 3 | EDGE-09 | — | N/A | unit + lint | `npm test -- src/lib/flowchart/edge-label-position.test.ts src/lib/flowchart/reactflow-serialization.test.ts; npm run lint` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/flowchart/edge-visual-styles.test.ts` — stubs EDGE-10 (created in Task 14-01-01)
- [ ] `src/lib/flowchart/edge-label-position.test.ts` — stubs EDGE-09 (created in Task 14-03-01)

*Serialization/migrate tests exist from Phase 12; edge-visual-styles and edge-label-position are Wave 0 stubs.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Toolbar arrastável não pan o canvas | EDGE-08 | Pointer + React Flow DOM | Duplo-clique edge, arrastar toolbar pelo handle, confirmar grafo estável |
| Label drag ao longo do path curvo | EDGE-09 | SVG path projection DOM | Edge bezier com label, drag ao longo da curva, save draft, reload — posição mantida |
| Hover vs selected visualmente distintos | EDGE-10 | Percepção visual | Hover edge sem click; click 1x — cores diferentes |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
