# Phase 29: Consolidação IA + Pipeline Fluxograma na Criação - Context

**Gathered:** 2026-06-30
**Status:** Ready for planning
**Mode:** Auto-generated (autonomous — recommendations accepted)

<domain>
## Phase Boundary

Analista gera fluxograma AS-IS a partir dos documentos persistidos, com preview de ConsolidatedInput e detecção de conflito multi-doc.

</domain>

<decisions>
## Implementation Decisions

### API
- `POST /api/processes/[id]/flowchart/generate-from-docs`
- Lê `extracted_text` de todos docs → monta `ConsolidatedInput` → pipeline Agents 1-5 existente (sem duplicar lógica)
- Reutilizar funções de `flowchart-queries` e agentes em `src/lib/agents/`

### UI Fontes tab
- Botão "Gerar fluxograma" — enabled se ≥1 doc com `extracted_text`
- Tooltip quando disabled
- Preview `ConsolidatedInputEditor` em drawer/dialog antes de Agents 2-5
- Conflitos multi-doc: estender `runCoherenceValidator` — UI lista docs em desacordo

### Rastreabilidade
- Badge header fluxograma: "Baseado em N documentos"

### Claude's Discretion
- Stream progress opcional para geração longa

</decisions>

<code_context>
## Existing Code Insights

- Pipeline 5 agentes documentado em flowchart-asis.mdc
- `ConsolidatedInputEditor` component existente
- `runCoherenceValidator` em agents
- `DocumentLibrary` na aba Fontes (Phase 27)

</code_context>

<specifics>
- Não duplicar lógica do pipeline AS-IS existente — extrair helper compartilhado se necessário

</specifics>

<deferred>
- Re-análise seletiva (Phase 30)

</deferred>
