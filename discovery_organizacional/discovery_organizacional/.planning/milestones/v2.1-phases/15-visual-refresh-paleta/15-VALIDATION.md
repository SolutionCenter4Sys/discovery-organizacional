---
phase: 15
slug: visual-refresh-paleta
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-06-24
---

# Phase 15 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- src/lib/flowchart/flow-node-tokens.test.ts` |
| **Full suite command** | `npm test -- src/lib/flowchart/flow-node-tokens.test.ts src/lib/flowchart/source-attribution.test.ts src/lib/import/normalize/graph-to-reactflow.test.ts src/components/processes/flowchart/editor/flow-toolbar-layout.test.ts` |
| **Estimated runtime** | ~12 seconds |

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
| 15-01-01 | 01 | 1 | DSGN-03 | T-15-01 / accept | N/A — CSS tokens | unit | `npm test -- src/lib/flowchart/flow-node-tokens.test.ts` | ❌ W0 | ⬜ pending |
| 15-01-02 | 01 | 1 | DSGN-03 | — | N/A | unit | `npm test -- src/lib/flowchart/flow-node-tokens.test.ts` | ❌ W0 | ⬜ pending |
| 15-02-01 | 02 | 2 | DSGN-04 | T-15-02 / accept | N/A | unit | `npm test -- src/lib/flowchart/source-attribution.test.ts` | ❌ W0 | ⬜ pending |
| 15-02-02 | 02 | 2 | DSGN-04 | — | N/A | lint + unit | `npm test -- src/lib/flowchart/source-attribution.test.ts` | ✅ | ⬜ pending |
| 15-03-01 | 03 | 2 | UI-03 | T-15-03 / accept | N/A | unit | `npm test -- src/components/processes/flowchart/editor/flow-toolbar-layout.test.ts` | ❌ W0 | ⬜ pending |
| 15-03-02 | 03 | 2 | UI-03 | — | N/A | human | Checkpoint browser — scroll + publicação | — | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/flowchart/flow-node-tokens.test.ts` — criado em Task 15-01-01 (TDD RED)
- [ ] `src/lib/flowchart/source-attribution.test.ts` — criado em Task 15-02-01
- [ ] `src/components/processes/flowchart/editor/flow-toolbar-layout.test.ts` — criado em Task 15-03-01

*graph-to-reactflow.test.ts já existe — reutilizado em 15-02.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Scroll interno mostra publicação | UI-03 | DOM + viewport | Ver Task 15-03-02 checkpoint |
| Cards com cor viva no canvas | DSGN-03 | Visual | Comparar action vs decision vs system após import |
| Selo Bot em nó importado | DSGN-04 | Visual | Importar PDF/PNG fixture; confirmar badge roxo |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies / human checkpoint
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
