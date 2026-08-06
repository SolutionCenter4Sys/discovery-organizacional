---
phase: 19
slug: golden-persist-ncia
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-25
---

# Phase 19 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test src/lib/import/fidelity/` |
| **Full suite command** | `npm test` |
| **E2E with PDF** | `IMPORT_FIXTURE_PDF_PATH=... OPENAI_API_KEY=... npm test src/lib/import/fidelity/003-negocios-1.integration.test.ts` |
| **Golden extract** | `GOLDEN_EXTRACT=1 IMPORT_FIXTURE_PDF_PATH=... OPENAI_API_KEY=... npm test src/lib/import/fidelity/extract-golden-draft.runner.test.ts` |
| **Estimated runtime** | ~30 seconds (unit); ~120s (integration with OpenAI) |

---

## Sampling Rate

- **After every task commit:** Run `npm test src/lib/import/fidelity/` (or scoped file under test)
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 60 seconds (unit path)

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 19-01-01 | 01 | 1 | FID-01 | — | N/A | unit | `npm test src/lib/import/__fixtures__/golden-schema.test.ts` | ✅ | ⬜ pending |
| 19-01-02 | 01 | 1 | FID-03 | — | N/A | integration | `GOLDEN_EXTRACT=1 ... npm test src/lib/import/fidelity/extract-golden-draft.runner.test.ts` | ✅ | ⬜ pending |
| 19-02-01 | 02 | 2 | FID-02 | — | N/A | unit | `npm test src/lib/import/fidelity/compare-fixture.test.ts` | ✅ | ⬜ pending |
| 19-03-01 | 03 | 3 | LAY-03, UX-01 | — | N/A | unit | `npm test src/lib/import/persist-visual-import.test.ts` | ✅ | ⬜ pending |
| 19-03-02 | 03 | 3 | UX-02 | — | N/A | unit | `npm test src/lib/import/persist-visual-import.test.ts` | ✅ | ⬜ pending |
| 19-04-01 | 04 | 1 | FID-04 | — | N/A | manual | Review `scripts/golden-fusion-README.md` + header comments | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `compare-fixture.test.ts` — casos com `persistedComments` / comment coverage (FID-02)
- [ ] `persist-visual-import.test.ts` — mock `createFlowComment`; casos com annotations
- [ ] `golden-schema.test.ts` — contagem ≥18 nós quando golden Account Plan promovido

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Analista ORG valida canvas com comentários nos cards | ROADMAP success #5 | Visual UAT | Importar Account Plan PDF; abrir popover de comentários em nós com annotations |
| Curadoria golden draft → golden commitado | FID-01 | Julgamento humano | Revisar `003-negocios-1.draft.json`; promover para `003-negocios-account-plan.golden.json` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s (unit)
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
