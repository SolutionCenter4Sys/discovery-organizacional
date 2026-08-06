# Scoring e Completude

**Última revisão:** 2026-06-22  
**Fontes:** `src/lib/scoring-engine.ts`, `src/lib/completeness.ts`

---

### calculateScores(responses, roiConfig?)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Calcular PA, FTE, ROI e categorias a partir de respostas Q11–Q20 |
| Camada | Client-safe (usado no chat e batch-import) |
| Persistência | `upsertScore` → `/api/scores/upsert` |

Métricas: automation_potential, fte_annual, roi_annual, impact scores por categoria.

---

### calculateCompleteness(responses)

| Campo | Detalhe |
|-------|---------|
| Objetivo | % perguntas respondidas + gaps |
| Uso | Hub processo — barra de progresso discovery |

Parâmetros ROI da simulação/settings vêm de `localStorage` `roi_config` — não do servidor.
