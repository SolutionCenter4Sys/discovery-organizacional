---
phase: 11
slug: subflows-e-richtext
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-06-23
---

# Phase 11 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- src/lib/flowchart/subflow-utils.test.ts` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test -- src/lib/flowchart/subflow-utils.test.ts`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green + checklist manual SUBF-01/02 no browser
- **Max feedback latency:** 20 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 11-01-01 | 01 | 1 | SUBF-01 | — | N/A | typecheck | `npx tsc --noEmit -p tsconfig.json` | ❌ W0 | ⬜ pending |
| 11-01-02 | 01 | 1 | SUBF-01 | — | N/A | unit | `npm test -- src/lib/flowchart/subflow-utils.test.ts` | ❌ W0 | ⬜ pending |
| 11-01-03 | 01 | 1 | SUBF-02 | T-11-01 | richtext detectado em semantic-diff | unit | `npm test -- src/lib/flowchart/semantic-diff.test.ts` | ✅ existe | ⬜ pending |
| 11-02-CP | 02 | 1 | SUBF-02 | T-11-SC | gate legitimidade pacotes [ASSUMED] | checkpoint | `blocking-human` antes do install | — | ⬜ pending |
| 11-02-01 | 02 | 1 | SUBF-02 | T-11-SC | Tiptap 3.27.1 fixado | smoke | `npm ls @tiptap/react @tiptap/starter-kit @tiptap/extension-link` | — | ⬜ pending |
| 11-02-02 | 02 | 1 | SUBF-02 | — | tokens CSS sem hardcode | lint | `npm run lint -- src/app/globals.css` | — | ⬜ pending |
| 11-03-01 | 03 | 2 | SUBF-01 | — | container sem NodeFrame | lint | `npm run lint -- .../node-types/subprocess-node.tsx` | — | ⬜ pending |
| 11-03-02 | 03 | 2 | SUBF-01 | — | guard `.ProseMirror` no canvas | lint | `npm run lint -- .../editor/canvas.tsx` | — | ⬜ pending |
| 11-03-CP | 03 | 2 | SUBF-01 | — | containment + delete cascade | manual | Checklist UAT canvas | — | ⬜ pending |
| 11-04-01 | 04 | 3 | SUBF-02 | T-11-01/02 | Link protocols + validate; nodrag/nopan/nokey | lint | `npm run lint -- .../subflow-richtext-editor.tsx` | — | ⬜ pending |
| 11-04-02 | 04 | 3 | SUBF-02 | T-11-01 | sem dangerouslySetInnerHTML; Mermaid flat | unit | `npm test` | — | ⬜ pending |
| 11-04-CP | 04 | 3 | SUBF-02 | T-11-02 | rejeita link javascript: | manual | Checklist UAT richtext inline | — | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

**Nota:** `migrate-reactflow-json.ts` e `semantic-diff.ts` já existem (Phase 7 parcialmente entregue); `extent` e `richtextContent`/clipboard subárvore são deltas desta fase. Clipboard hooks de Phase 7 ausentes — a fase entrega duplicar subárvore via `cloneSubflowSubtree` + `duplicateNode` existente, sem depender de `use-flow-clipboard.ts`.

---

## Wave 0 Requirements

- [ ] `src/lib/flowchart/subflow-utils.ts` — hit-test, sort, clone, collect descendants (11-01-01)
- [ ] `src/lib/flowchart/subflow-utils.test.ts` — cobre SUBF-01 (11-01-02)
- [ ] `extent?` adicionado a `ReactFlowNode` em `src/types/flowchart.ts` (11-01-01)
- [ ] Atualizar `nodeSemanticSignature`/`normalizeFlowJsonForCompare` para `richtextContent` + `extent` (11-01-03)
- [ ] `semantic-diff.test.ts` — caso `richtextContent` + `extent` (11-01-03)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Edição richtext inline sem modal | SUBF-02 | Tiptap em React Flow node — foco/teclado | Criar subflow, negrito/lista/link, salvar, recarregar |
| Arrastar nós para dentro do grupo | SUBF-01 | Hit-test visual no canvas | Arrastar action para subprocess; mover grupo move filhos |
| Undo/redo com foco no editor | SUBF-02 | Conflito Ctrl+Z Tiptap vs canvas | Editar richtext, Ctrl+Z não corrompe grafo |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 20s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
