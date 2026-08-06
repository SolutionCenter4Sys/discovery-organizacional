---
phase: 60-catalogo-sla-por-servico
plan: 03
subsystem: tokens
tags: [sla, tokens, overdue-badge, snapshot]

requires:
  - phase: 60-01
    provides: sla helpers + snapshot columns
provides:
  - createTokensDemand SLA snapshot
  - Tokens UI service selector + overdue badge
  - Handoff docs Phase 60 contract
affects: []

tech-stack:
  added: []
  patterns: [snapshot-on-create, informative-overdue-badge]

key-files:
  created: []
  modified:
    - src/lib/db/tokens-queries.ts
    - src/lib/db/tokens-queries.test.ts
    - src/app/tokens/page.tsx
    - .cursor/docs/integrations/agent-catalog-tickets-handoff.md

key-decisions:
  - "Snapshot via UPDATE after INSERT using created_at clock"
  - "Zero edits to transitionTokensDemand body"

requirements-completed: [SLA-02, SLA-03]

completed: 2026-07-31
---

# Plan 60-03 Summary

Tokens demands snapshot typed SLA at create; UI shows formatSla / Badge "SLA estourado".

## Self-Check: PASSED

- [x] createTokensDemand uses resolveEffectiveSla + computeSlaDueAt
- [x] transitionTokensDemand untouched for SLA
- [x] Vitest tokens-queries + sla — 22 passed
- [x] page has `SLA estourado`, service_id, Badge
- [x] Handoff documents sla_due_at + no FSM block

## Commits

- `10bfdeab0` feat(60-03): snapshot SLA on demand create and show overdue badge
