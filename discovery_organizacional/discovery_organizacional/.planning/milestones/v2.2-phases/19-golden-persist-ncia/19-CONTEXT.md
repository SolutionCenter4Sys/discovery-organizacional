---
phase: 19-golden-persist-ncia
type: infrastructure
status: active
---

# Phase 19 — Context

**Goal:** Golden Account Plan curado, persistência de comentários no import visual, métricas de cobertura em `compareFixture`, harness ORG documentado.

**Upstream:** Phases 16–18 entregam `ImportAnnotation`, `annotations[]` no grafo e `attachToNodeId` resolvido em `graphToReactFlow`.

**Escopo:** `__fixtures__/003-negocios-account-plan.golden.json`, `fidelity/*`, `persist-visual-import.ts`, rotas `apply`/`from-import`, `scripts/golden-fusion.mjs`.

**Fora de escopo:** Novo pipeline de extração; multi-tenant; UI de popover (já existente).

**Requisitos:** LAY-03, UX-01, UX-02, FID-01..04
