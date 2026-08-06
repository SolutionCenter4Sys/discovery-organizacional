# Agentes IA — Auxiliares

**Última revisão:** 2026-06-22

---

### runAutomationPrefill({ processId, mermaid, consolidatedInput? })

| Campo | Detalhe |
|-------|---------|
| Objetivo | Pré-preencher respostas Q11–Q20 a partir do fluxograma mapeado |
| Arquivo | `src/lib/agents/automation-prefill.ts` |
| Rota | `POST /api/processes/[id]/automation-prefill` |
| Chamadores | Hub processo — CTA "Avaliar para automação" |

---

### runImportConsolidator(...)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Consolidar metadados pós-import visual para `consolidated_input` |
| Arquivo | `src/lib/agents/import-consolidator.ts` |
| Uso | Wiring import Miro / visual persist |

---

Rotas analíticas (não em `lib/agents/`): cross-reference, executive-report, area-intelligence — prompts inline nas routes. Ver [../../api/batch-analytics.md](../../api/batch-analytics.md).
