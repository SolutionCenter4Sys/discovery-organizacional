---
phase: 18-normalizer-fidelidade
plan: 02
subsystem: import
tags: [classify-node-type, branch-label, validate-topology, gateways]

requires:
  - phase: 18-normalizer-fidelidade
    plan: 01
    provides: dimensões uniformes e fusão PDF segura
provides:
  - resolveEllipseTypes sem middle→end
  - appendBranchLabelWarnings para N≥2 saídas
  - validateTopology relaxado (warning só out=0)
affects: [18-03, compare-fixture]

tech-stack:
  added: []
  patterns: ["D-02 paridade classify-node-type ↔ graph-topology", "NOR-03 multi-gateway verbatim"]

key-files:
  created:
    - src/lib/import/__fixtures__/ellipse-milestones.json
    - src/lib/import/__fixtures__/gateway-multi.json
  modified:
    - src/lib/import/normalize/classify-node-type.ts
    - src/lib/import/normalize/classify-node-type.test.ts
    - src/lib/import/fidelity/graph-topology.ts
    - src/lib/import/normalize/branch-label.ts
    - src/lib/import/normalize/branch-label.test.ts
    - src/lib/import/fidelity/validate-topology.ts
    - src/lib/import/fidelity/validate-topology.test.ts

key-decisions:
  - "Elipse in≥1 out≥1 classifica start (marco intermediário Account Plan)"
  - "Validação BPM não força out=2 em losangos — apenas alerta sem saídas"

requirements-completed: [NOR-04, NOR-03]

duration: 12min
completed: 2026-06-25
---

# Phase 18 Plan 02: Ellipses + Multi-Gateway Summary

**Marcos intermediários renderizam como start; gateways 3+ saídas preservam labels sem warnings binários falsos.**

## Accomplishments

- Removido bloco middle→end em `resolveEllipseTypes` e `resolveTerminalNodeIds`
- `appendBranchLabelWarnings` generalizado com `outs.length < 2` skip e mensagens dinâmicas
- Fixtures `ellipse-milestones.json` e `gateway-multi.json` com testes de paridade D-02

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Teste END_HAS_OUTGOING atualizado para NOR-04**
- **Found during:** Task 2
- **Issue:** Fixture `end-with-outgoing.json` era falso positivo com heurística antiga
- **Fix:** Teste verifica ausência de END_HAS_OUTGOING falso em dois starts paralelos

## Self-Check: PASSED
