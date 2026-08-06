---
phase: 60
slug: catalogo-sla-por-servico
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-07-31
---

# Phase 60 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest ^3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npx vitest run src/lib/catalog/sla.test.ts src/lib/db/catalog-services-queries.test.ts` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run src/lib/catalog/sla.test.ts src/lib/db/catalog-services-queries.test.ts`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 60-01-T2 | 01 | 1 | SLA-02/03/04 | T-60-01 | helper puro; sem FSM | unit | `npx vitest run src/lib/catalog/sla.test.ts` | ❌ Plan 01 | ⬜ pending |
| 60-01-T3 | 01 | 1 | — | — | schema push migrate | migrate | `npm run migrate` | ✅ 025 | ⬜ pending |
| 60-02-T1 | 02 | 2 | SLA-01/04 | T-60-04..08 | whitelist + audit genérico | unit | `npx vitest run src/lib/db/catalog-services-queries.test.ts` | ✅ estender | ⬜ pending |
| 60-02-T1b | 02 | 2 | SLA-02 | — | compose tipado | unit | `npx vitest run src/lib/catalog/compose-service-document.test.ts` | ✅ estender | ⬜ pending |
| 60-03-T1 | 03 | 2 | SLA-02/03 | T-60-09..10 | snapshot; sem touch FSM | unit | `npx vitest run src/lib/db/tokens-queries.test.ts` | ✅ estender | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/catalog/sla.ts` — módulo sob teste (criar com os testes)
- [ ] `src/lib/catalog/sla.test.ts` — covers SLA-02/03 + resolveEffectiveSla (prep 63)
- [ ] Estender `src/lib/db/catalog-services-queries.test.ts` — INSERT/UPDATE sla_valor/sla_unidade + audit
- [ ] Estender testes de tokens-queries / api demands — snapshot fields
- [ ] Framework install: N/A — Vitest já no projeto

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Form de serviço persiste valor+unidade+texto | SLA-01 | UI visual | Abrir catálogo → editar serviço → salvar SLA → recarregar e conferir |
| Detalhe serviço e demanda mostram SLA | SLA-02 | UI visual | Abrir serviço e demanda com service_id → conferir texto formatado |
| Badge de estouro com Tokens ON | SLA-03 | UI + feature flag | Demanda antiga vs nova; Tokens OFF não exige badge |
| Audit lista mudança de SLA | SLA-04 | UI audit trail | Alterar SLA → abrir histórico do serviço |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
