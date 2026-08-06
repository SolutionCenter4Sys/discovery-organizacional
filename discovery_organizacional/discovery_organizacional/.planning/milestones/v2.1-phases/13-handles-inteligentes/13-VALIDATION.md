---
phase: 13
slug: handles-inteligentes
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-06-24
---

# Phase 13 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- src/lib/flowchart/handle-visibility.test.ts` |
| **Full suite command** | `npm test -- src/lib/flowchart/handle-visibility.test.ts src/lib/flowchart/node-handle-positions.test.ts` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run quick run command for the plan's touched test files
- **After every plan wave:** Run full suite command above
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 20 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 13-01-01 | 01 | 1 | CONN-04 | T-13-01 / accept | N/A — UI state machine | unit | `npm test -- src/lib/flowchart/handle-visibility.test.ts` | ❌ W0 | ⬜ pending |
| 13-01-02 | 01 | 1 | CONN-04 | — | N/A | unit + grep | `npm test -- src/lib/flowchart/handle-visibility.test.ts` | ❌ W0 | ⬜ pending |
| 13-02-01 | 02 | 2 | CONN-05 | T-13-03 / accept | N/A — pure geometry | unit | `npm test -- src/lib/flowchart/node-handle-positions.test.ts` | ❌ W0 | ⬜ pending |
| 13-02-02 | 02 | 2 | CONN-05 | — | N/A | unit + lint | `npm test -- src/lib/flowchart/handle-visibility.test.ts src/lib/flowchart/node-handle-positions.test.ts` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/flowchart/handle-visibility.test.ts` — criado em Task 13-01-01
- [ ] `src/lib/flowchart/node-handle-positions.test.ts` — criado em Task 13-02-01

*Wave 0 = test files criados na primeira task de cada lib; não há scaffold prévio.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Handles invisíveis em repouso no canvas | CONN-04 | DOM/React Flow | Abrir editor; sem hover — zero handles visíveis |
| Handles nos vértices do losango | CONN-05 | Percepção visual | Hover nó decisão; handles nos 4 pontas do losango |
| Linger ao mover para handle | CONN-04 | Pointer UX | Hover card → mover para handle sem sumir |
| Resize losango mantém alinhamento | CONN-05 | NodeResizer | Redimensionar decisão; handles seguem vértices |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 20s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
