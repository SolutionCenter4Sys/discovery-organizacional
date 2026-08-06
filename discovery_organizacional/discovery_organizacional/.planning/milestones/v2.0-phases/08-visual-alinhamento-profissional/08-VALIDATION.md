---
phase: 8
slug: visual-alinhamento-profissional
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-23
---

# Phase 8 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npx vitest run src/lib/flowchart/helper-lines.test.ts src/lib/flowchart/marker-utils.test.ts` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run src/lib/flowchart/helper-lines.test.ts src/lib/flowchart/marker-utils.test.ts`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 08-01-01 | 01 | 1 | INTR-01 | — | N/A | unit | `npx vitest run src/lib/flowchart/helper-lines.test.ts` | ❌ W0 | ⬜ pending |
| 08-02-01 | 02 | 1 | EDGE-03/05 | T-8-01 | markerEnd shape validated on migrate | unit | `npx vitest run src/lib/flowchart/marker-utils.test.ts` | ❌ W0 | ⬜ pending |
| 08-02-02 | 02 | 1 | EDGE-04 | — | N/A | unit | `npx vitest run src/lib/flowchart/edge-path.test.ts` | ❌ W0 | ⬜ pending |
| 08-03-01 | 03 | 2 | EDIT-01 | T-8-02 | label commit via textContent only | manual UAT | U7 checklist | — | ⬜ pending |
| 08-03-02 | 03 | 2 | EDIT-03 | — | N/A | manual UAT | U8 checklist | — | ⬜ pending |
| 08-04-01 | 04 | 2 | DSGN-01/02 | — | N/A | manual UAT | U9/U10 checklist | — | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/flowchart/helper-lines.ts` + `helper-lines.test.ts` — INTR-01
- [ ] `src/lib/flowchart/marker-utils.ts` + test — EDGE-03/05
- [ ] `src/lib/flowchart/migrate-reactflow-json.ts` + test — dependência Phase 7 (stub se necessário)
- [ ] Extrair `getPathFor` step case para `edge-path.ts` testável — EDGE-04
- [ ] Atualizar `round-trip.test.ts` para assertar `markerEnd` preservado

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Helper lines visuais + snap durante drag | INTR-01 | Overlay SVG + percepção visual | U1–U3: arrastar nó, ver linhas H/V azuis, snap ±4px |
| Edge marker picker UI | EDGE-03/05 | Interação duplo-clique + painel | U4–U5: nova edge com seta; trocar Arrow/OpenArrow/None |
| Edge type selector | EDGE-04 | Render path visual | U6: painel → step/straight/bezier/smoothstep |
| WYSIWYG label sem borda fantasma | EDIT-01 | Typography match visual | U7: duplo-clique nó, editar, comparar fonte/padding |
| Resize handles discretos | EDIT-03 | Dimensões visuais | U8: selecionar nó, handles ≤6px neutros |
| Blueprint aesthetic | DSGN-01 | Design review | U9: grid limpo, fundo #141824, sem gradiente radial |
| Paleta neutra | DSGN-02 | Design review | U10: sidebar neutra, sem "cara de chatbot" |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
