---
phase: 7
slug: funda-o-do-editor-interativo
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-23
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest ^3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- src/lib/flowchart/migrate-reactflow-json.test.ts src/lib/flowchart/flow-clipboard.test.ts src/lib/flowchart/flow-history.test.ts` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run quick run command above
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 07-01-01 | 01 | 1 | SCHM-01 | — | N/A | unit | `npm test -- migrate-reactflow-json.test.ts` | ❌ W0 | ⬜ pending |
| 07-01-02 | 01 | 1 | SCHM-02 | T-7-01 | Migrador tolerante sem eval/throw | unit | `npm test -- migrate-reactflow-json.test.ts` | ❌ W0 | ⬜ pending |
| 07-02-01 | 02 | 2 | HIST-02 | — | N/A | unit | `npm test -- flow-history.test.ts` | ❌ W0 | ⬜ pending |
| 07-02-02 | 02 | 2 | HIST-01 | — | IDs remapeados | unit | `npm test -- flow-clipboard.test.ts` | ❌ W0 | ⬜ pending |
| 07-03-01 | 03 | 2 | INTR-02/03/04 | — | N/A | manual | Checklist pan/scroll | — | ⬜ pending |
| 07-03-02 | 03 | 2 | CONN-01 | — | Handles serializados | unit | `npm test -- flow-serialization.test.ts` | ❌ W0 | ⬜ pending |
| 07-04-01 | 04 | 3 | EDIT-02 | — | Guard multi-select | unit | `npm test -- flow-edit-guard.test.ts` | ❌ W0 | ⬜ pending |
| 07-04-02 | 04 | 3 | EDGE-07 | — | N/A | manual | Checklist edge double-click | — | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/flowchart/migrate-reactflow-json.ts` + `.test.ts` — fixtures v1 legado
- [ ] `src/lib/flowchart/flow-history.ts` + `.test.ts`
- [ ] `src/lib/flowchart/flow-clipboard.ts` + `.test.ts`
- [ ] Atualizar fixtures existentes para aceitar `version: 1 | 2`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Pan RMB no canvas | INTR-02/03 | Sem jsdom no Vitest | Segurar RMB e arrastar no pane; verificar cursor grab/grabbing |
| Scroll rola página | INTR-04 | Interação browser | Scroll wheel sobre canvas deve rolar página, não zoom |
| Edge toolbar duplo-clique | EDGE-07 | Evento RF | Hover não abre toolbar; duplo-clique abre painel |
| Pan RMB sobre nó | INTR-02 | Issue #4324 upstream | Documentar se pan falha sobre nó draggable |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
