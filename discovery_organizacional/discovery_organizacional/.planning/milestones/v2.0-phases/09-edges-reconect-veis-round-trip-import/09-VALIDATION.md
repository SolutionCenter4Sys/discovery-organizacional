---
phase: 9
slug: edges-reconect-veis-round-trip-import
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-23
---

# Phase 9 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest ^3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npx vitest run src/lib/flowchart/import-round-trip.test.ts src/lib/import/normalize/graph-to-reactflow.test.ts -x` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run <files-touched>.test.ts -x`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 09-01-01 | 01 | 1 | EDGE-01 | — | N/A | unit | `npx vitest run src/lib/flowchart/reconnect-edge.test.ts -x` | ❌ W0 | ⬜ pending |
| 09-01-02 | 01 | 1 | EDGE-01 | — | N/A | manual | Abrir processo, reconectar extremidade de edge | manual-only | ⬜ pending |
| 09-02-01 | 02 | 1 | EDGE-02 | — | N/A | unit | `npx vitest run src/components/processes/flowchart/editor/edge-types/edge-types.test.ts -x` | ❌ W0 | ⬜ pending |
| 09-03-01 | 03 | 2 | SCHM-03 | T-9-01 | Validar source/target ∈ nodes | unit | `npx vitest run src/lib/import/normalize/graph-to-reactflow.test.ts -x` | ✅ estender | ⬜ pending |
| 09-03-02 | 03 | 2 | SCHM-03 | T-9-01 | Serialização bidirecional sem perda v2 | unit | `npx vitest run src/lib/flowchart/import-round-trip.test.ts -x` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/flowchart/reactflow-edge-serialization.ts` — helpers extraídos de canvas
- [ ] `src/lib/flowchart/import-round-trip.test.ts` — SCHM-03
- [ ] `src/lib/flowchart/reconnect-edge.test.ts` — wrapper/options Orchestra
- [ ] `src/components/processes/flowchart/editor/edge-types/edge-types.test.ts` — registry keys
- [ ] Estender `graph-to-reactflow.test.ts` — asserts `markerEnd`, `version: 2`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Drag reconnect de extremidade de edge | EDGE-01 | Interação React Flow no browser | Importar fluxo, abrir editor, arrastar extremidade para outro handle; confirmar sem duplicata |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
