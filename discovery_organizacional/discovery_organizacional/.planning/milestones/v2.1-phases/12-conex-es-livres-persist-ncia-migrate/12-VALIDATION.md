---
phase: 12
slug: conex-es-livres-persist-ncia-migrate
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-06-24
---

# Phase 12 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- src/lib/flowchart/connect-edge.test.ts` |
| **Full suite command** | `npm test -- src/lib/flowchart/connect-edge.test.ts src/hooks/use-proximity-connect.test.ts src/lib/flowchart/migrate-reactflow-json.test.ts src/lib/flowchart/reactflow-serialization.test.ts` |
| **Estimated runtime** | ~15 seconds |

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
| 12-01-01 | 01 | 1 | CONN-03 | T-12-01 / accept | N/A — editor graph mutation | unit | `npm test -- src/lib/flowchart/connect-edge.test.ts` | ✅ | ✅ green |
| 12-01-02 | 01 | 1 | CONN-03 | — | N/A | unit + grep | `npm test -- src/lib/flowchart/connect-edge.test.ts src/hooks/use-proximity-connect.test.ts` | ✅ | ✅ green |
| 12-02-01 | 02 | 2 | SCHM-04 | T-12-03 / mitigate | migrate valida typeof number | unit | `npm test -- src/lib/flowchart/migrate-reactflow-json.test.ts` | ✅ | ✅ green |
| 12-02-02 | 02 | 2 | SCHM-04 | — | N/A | unit | `npm test -- src/lib/flowchart/reactflow-serialization.test.ts src/lib/flowchart/migrate-reactflow-json.test.ts` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `src/lib/flowchart/connect-edge.test.ts` — stubs for CONN-03 (created in Task 12-01-01)

*Existing infrastructure covers migrate and serialization tests; connect-edge.test.ts is the only Wave 0 stub.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Segunda edge visível no canvas após drag handle | CONN-03 | React Flow DOM | Abrir processo, conectar A→B duas vezes, confirmar 2 edges no painel |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** passed 2026-06-24
