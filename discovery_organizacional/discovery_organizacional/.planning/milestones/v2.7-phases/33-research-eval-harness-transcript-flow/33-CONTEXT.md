# Phase 33: Research + Eval Harness - Context

**Gathered:** 2026-07-01  
**Status:** Ready for planning  
**Mode:** User-driven (print NPS + VTT Teams)

<domain>
## Phase Boundary

Estabelecer baseline mensurável do motor legado vs golden BPMN para o fluxo NPS (`teams-gravacao-discovery.vtt`). Entregar harness de métricas, fixture golden e script de benchmark reproduzível — sem alterar ainda o pipeline de produção.

</domain>

<decisions>
## Implementation Decisions

### Métricas obrigatórias
- Gateway ratio ≤ 35% no golden NPS
- Zero atividades classificadas como `{...}`
- Mínimo 8 atividades `[verbo infinitivo]`
- Lint BPM sem erros

### Baseline
- Rodar motor legado (input-validator + mermaid-generator gpt-4o) e registrar FAIL esperado
- Documentar em RESEARCH.md

### Entregáveis
- `src/lib/flowchart/transcript-flow/eval-metrics.ts` + testes
- `scripts/benchmark-transcript-flow.ts`
- Golden JSON NPS

</decisions>
