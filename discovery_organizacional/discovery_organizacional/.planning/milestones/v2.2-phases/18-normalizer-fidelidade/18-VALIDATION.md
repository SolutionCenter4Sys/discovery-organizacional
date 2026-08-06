---
phase: 18
slug: normalizer-fidelidade
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-25
---

# Phase 18 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- src/lib/import/normalize/` |
| **Full suite command** | `npm test -- src/lib/import/` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test -- src/lib/import/normalize/`
- **After every plan wave:** Run `npm test -- src/lib/import/`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 18-01-01 | 01 | 1 | NOR-05 | — | N/A | unit | `npm test -- src/lib/import/extractors/pdf-fusion.test.ts` | ✅ | ⬜ pending |
| 18-01-02 | 01 | 1 | NOR-01 | — | Labels truncados 120 chars | unit | `npm test -- src/lib/import/normalize/apply-import-layout.test.ts` | ✅ | ⬜ pending |
| 18-02-01 | 02 | 2 | NOR-04 | — | N/A | unit | `npm test -- src/lib/import/normalize/classify-node-type.test.ts` | ✅ | ⬜ pending |
| 18-02-02 | 02 | 2 | NOR-03 | — | N/A | unit | `npm test -- src/lib/import/normalize/branch-label.test.ts` | ✅ | ⬜ pending |
| 18-03-01 | 03 | 3 | NOR-02 | T-18-01 | Placeholder labels truncados | unit | `npm test -- src/lib/import/normalize/graph-to-reactflow.test.ts` | ✅ | ⬜ pending |
| 18-03-02 | 03 | 3 | LAY-02 | — | N/A | unit | `npm test -- src/lib/import/normalize/attach-annotations.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/import/normalize/attach-annotations.ts` + `attach-annotations.test.ts` — LAY-02 (após tipos Phase 16)
- [ ] `src/lib/import/__fixtures__/gateway-multi.json` — fixture 3 saídas prospecção
- [ ] `src/lib/import/__fixtures__/ellipse-milestones.json` — NOR-04
- [ ] Atualizar `graph-to-reactflow.test.ts` — NOR-01 posição vs dimensão; NOR-02 placeholder
- [ ] Atualizar `pdf-fusion.test.ts` — NOR-05 condição vazia

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Marco intermediário visual como círculo verde | NOR-04 | Render React Flow no browser | Importar fixture Account Plan; confirmar elipse intermediária não usa card vermelho `end` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
