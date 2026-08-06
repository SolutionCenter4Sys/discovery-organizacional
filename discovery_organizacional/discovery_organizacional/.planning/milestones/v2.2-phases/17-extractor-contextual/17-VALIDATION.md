---
phase: 17
slug: extractor-contextual
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-06-25
updated: 2026-06-25
---

# Phase 17 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- src/lib/import/extractors/pdf-fusion.test.ts src/lib/import/extractors/pdf-fusion-segregate.test.ts` |
| **Full suite command** | `npm test -- src/lib/import/extractors/` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test -- src/lib/import/extractors/pdf-fusion.test.ts src/lib/import/extractors/pdf-fusion-segregate.test.ts`
- **After every plan wave:** Run `npm test -- src/lib/import/extractors/`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 17-01-01 | 01 | 0 | IMP-03 | T-17-01 | N/A | unit | `npm test -- src/lib/import/extractors/pdf-fusion.test.ts -t dropSpurious` | ✅ | ✅ green |
| 17-01-02 | 01 | 0 | LAY-01 | — | N/A | unit | `npm test -- src/lib/import/extractors/pdf-fusion-segregate.test.ts` | ✅ | ✅ green |
| 17-02-01 | 02 | 1 | LAY-01 | T-17-03 | N/A | unit | `npm test -- src/lib/import/extractors/pdf-fusion-segregate.test.ts -t segregate` | ✅ | ✅ green |
| 17-02-02 | 02 | 1 | IMP-02 | — | N/A | unit | `npm test -- src/lib/import/extractors/pdf-fusion.test.ts -t fuseLabelsByText` | ✅ | ✅ green |
| 17-03-01 | 03 | 2 | IMP-05 | — | N/A | unit | `npm test -- src/lib/import/extractors/pdf-fusion.test.ts -t mergeStripGraphs` | ✅ | ✅ green |
| 17-03-02 | 03 | 2 | IMP-01 | — | N/A | unit | `npm test -- src/lib/import/extractors/pdf-fusion.test.ts -t "IMP-01 smoke"` | ✅ | ✅ green |
| 17-04-01 | 04 | 3 | IMP-01..05 | T-17-09 | N/A | integration | `npm test -- src/lib/import/fidelity/003-negocios-1.integration.test.ts` | ✅ | ✅ green (skip sem env) |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `src/lib/import/extractors/pdf-fusion-segregate.ts` — módulo segregação
- [x] `src/lib/import/extractors/pdf-fusion-segregate.test.ts` — spans fixture com citação+bullets
- [x] `src/lib/import/extractors/pdf-fusion.test.ts` — caso rhombus vazio preservado
- [x] `src/lib/import/__fixtures__/pdf-fusion-segregate-spans.json` — spans sintéticos Account Plan-like

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| ≥18 nós no PDF `003 Negócios (1).pdf` | IMP-01 | PDF fora do git; OpenAI real | Rodar `scripts/golden-fusion.mjs` com PDF ORG local |
| 3 prospecções distintas | IMP-05 | Depende de visão+dedup tuning | Comparar labels no output golden-fusion |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** ready for `/gsd:verify-work 17`
