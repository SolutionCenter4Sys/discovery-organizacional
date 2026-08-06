---
phase: 10
slug: path-editavel-proximity-connect
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-06-23
---

# Phase 10 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- edge-paths use-proximity-connect` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test -- <affected-module>`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | Status |
|---------|------|------|-------------|-----------|-------------------|--------|
| 10-01-01 | 01 | 1 | EDGE-06 | unit | `npm test -- edge-paths` | ⬜ pending |
| 10-01-02 | 01 | 1 | EDGE-06 | unit | `npm test -- edge-paths` | ⬜ pending |
| 10-02-01 | 02 | 2 | EDGE-06 | unit + lint | `npm test -- edge-paths; npm run lint` | ⬜ pending |
| 10-02-02 | 02 | 2 | EDGE-06 | lint | `npm run lint` | ⬜ pending |
| 10-03-01 | 03 | 2 | CONN-02 | unit | `npm test -- use-proximity-connect` | ⬜ pending |
| 10-03-02 | 03 | 2 | CONN-02 | lint | `npm run lint` | ⬜ pending |
| 10-03-03 | 03 | 2 | CONN-02 | manual | checkpoint human-verify | ⬜ pending |

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements. No Wave 0 stubs needed.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Arrastar CP redireciona edge visualmente | EDGE-06 | Interação pointer no canvas | Selecionar edge bezier → arrastar círculo CP → path muda sem recriar edge |
| Proximity preview + auto-connect | CONN-02 | Drag de nó no browser | Arrastar nó a <40px de outro → preview aparece → soltar cria edge |

---

## Validation Sign-Off

- [x] All tasks have automated verify or manual checkpoint
- [x] Sampling continuity maintained
- [x] Wave 0 N/A — Vitest exists
- [x] No watch-mode flags
- [ ] `nyquist_compliant: true` after execution green

**Approval:** pending
