---
phase: 16
slug: contrato-em-camadas
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-06-25
---

# Phase 16 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- src/lib/import/types.test.ts src/lib/import/extractors/vision-schema.test.ts` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run quick run command
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 16-01-01 | 01 | 1 | LAY-04 | — | N/A | unit | `npm test -- src/lib/import/types.test.ts` | ✅ | ⬜ pending |
| 16-01-02 | 01 | 1 | LAY-04 | — | N/A | unit | `npm test -- src/lib/import/extractors/vision-schema.test.ts` | ✅ | ⬜ pending |
| 16-01-03 | 01 | 1 | LAY-04 | T-16-01 / accept | Zod strict rejects invalid kind | unit | `npm test -- src/lib/import/extractors/vision-schema.test.ts` | ✅ | ⬜ pending |
| 16-01-04 | 01 | 1 | LAY-04 | — | N/A | lint | `npm run lint` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Novos casos em `vision-schema.test.ts` — backward-compat, parse com annotations, round-trip, kind inválido
- [ ] Novo caso em `types.test.ts` — `ImportAnnotation` exportável via barrel

*Infraestrutura Vitest existente cobre o framework; apenas casos novos necessários.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| — | — | — | — |

*All phase behaviors have automated verification.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
