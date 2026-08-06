---
phase: 18-normalizer-fidelidade
status: passed
verified: 2026-06-25
---

# Phase 18 — Verification

## Automated

| Check | Result |
|-------|--------|
| `npm test -- src/lib/import/normalize/` | PASS (89 tests) |
| `npm test -- src/lib/import/fidelity/` | PASS (incl. validate-topology, compare-fixture) |
| `npm test -- src/lib/import/` | PASS (274 tests, 2 skipped) |
| `npm test -- src/lib/import/extractors/pdf-fusion.test.ts` | PASS (14 tests) |

## Success Criteria

| # | Criterion | Status |
|---|-----------|--------|
| 1 | Cards importados com width/height canônicos (action 180×64 via SSOT) | PASS |
| 2 | dropSpuriousNodes preserva losangos vazios e nós conectados curtos | PASS |
| 3 | Gateway 3+ saídas mantém labels sem forçar Sim/Não | PASS |
| 4 | Elipse intermediária não vira end automaticamente | PASS |
| 5 | Aresta órfã gera placeholder + warning — não desaparece | PASS |

## Requirements

| ID | Status | Evidence |
|----|--------|----------|
| NOR-01 | PASS | `resolveImportNodeSize` → `nodeSizeFallback` |
| NOR-02 | PASS | `graph-to-reactflow` placeholders + testes |
| NOR-03 | PASS | `branch-label` + `gateway-multi.json` fixture |
| NOR-04 | PASS | `ellipse-milestones.json` + paridade D-02 |
| NOR-05 | PASS | `dropSpuriousNodes` rhombus/incident rules |
| LAY-02 | PASS | `attach-annotations.ts` + overlap |

## Plans

| Plan | Status |
|------|--------|
| 18-01 | Complete |
| 18-02 | Complete |
| 18-03 | Complete |
