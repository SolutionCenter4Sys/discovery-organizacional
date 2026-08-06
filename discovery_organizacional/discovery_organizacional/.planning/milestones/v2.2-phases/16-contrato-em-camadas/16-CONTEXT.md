# Phase 16: Contrato em Camadas - Context

**Gathered:** 2026-06-25
**Status:** Ready for planning
**Mode:** Auto-generated (infrastructure phase — smart discuss skipped)

<domain>
## Phase Boundary

Contrato de dados pronto para fluxo + anotações sem quebrar extractors existentes. Fase contract-only (LAY-04): definir `ImportAnnotation` e `annotations?` em `ImportGraph` + schema Zod vision, sem consumo nesta fase.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion
All implementation choices are at Claude's discretion — pure infrastructure phase. Seguir 16-RESEARCH.md: union literal `"contextual"`, reutilizar `ImportBBox`, campo `annotations?` opcional no final de `ImportGraph`, `.optional()` (não `.nullable()`) no schema Zod.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `ImportBBox`, `ImportGraph`, `visionBboxSchema`, `visionGraphLlmSchema` em `src/lib/import/`
- Barrel `src/lib/import/index.ts` com re-exports de tipos

### Established Patterns
- Union types de string literals (não enum TS)
- Campos opcionais com `?` para backward-compat
- Zod `.nullable().optional()` em bbox de nós vision

### Integration Points
- Phase 17 popula `annotations` na extração
- Phase 18 resolve `attachToNodeId` por proximidade

</code_context>

<specifics>
## Specific Ideas

No specific requirements — infrastructure phase. Plano 16-01-PLAN.md já detalha tasks TDD.

</specifics>

<deferred>
## Deferred Ideas

None — infrastructure phase.

</deferred>
