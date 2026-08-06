---
status: human_needed
phase: 50
score: 8/8
date: 2026-07-10
---

# Verification — Phase 50

## Must-haves (automated / code)

| # | Criterion | Evidence | Status |
|---|-----------|----------|--------|
| 1 | Toggle “Visualização simples” na OperationalMetricsBar | `role="switch"` + label; props `simpleView` / `onToggleSimpleView` | passed |
| 2 | Pill toggles (não checkbox nativo) | Grep: zero `type="checkbox"` em `operational-metrics-bar.tsx` | passed |
| 3 | Simples ON oculta duração/SLA; mantém responsável/sistemas | `getOperationalBadgeVisibility` + testes (7) | passed |
| 4 | Simples ON força anim OFF (AND) | `shouldAnimateTransfer({ simpleView: true })` → false; testes (6) | passed |
| 5 | Anim toggle disabled com preferência preservada | `animationsDisabled={simpleView}`; não muta `showTransferAnimationsGlobal` | passed |
| 6 | Sessão only — não persiste no JSON | `useState`; `__simpleView` via display*; `stripUiEphemeralFields` | passed |
| 7 | Σ subprocesso / frequency labels / chips métricas intactos | Sem gating em subprocess-node; `formatTransferFrequency` sempre; chips sempre render | passed |
| 8 | Docs flowchart-ui.md | Seção **Visualização simples** + revisão 2026-07-10 | passed |

## Test results

```
npx vitest run src/lib/flowchart/edge-frequency.test.ts \
  src/components/processes/flowchart/editor/node-operational-badges.test.ts
→ 2 files, 13 tests passed
```

## Human verification

1. Abrir editor de fluxograma com nós que tenham duração + SLA + frequência de transferência
2. Ligar **Visualização simples** → badges ⏱/SLA somem; partículas param; **Animações** fica greyed
3. Desligar simples → chrome e animação restauram sem reload (preferência de Animações preservada)
4. Confirmar Σ do subprocesso, labels de frequência nas edges e chips da barra permanecem

## Gaps

None for automated criteria. UAT visual recommended above.

## Plans

- [x] 50-01 — logic + tests (`21bcc1023`, `e4d743e68`, `f8dccb33a`, `8a74acc87`)
- [x] 50-02 — UI + wiring + docs (`b6de52c98`, `765ef44df`, `1593e6f13`)
