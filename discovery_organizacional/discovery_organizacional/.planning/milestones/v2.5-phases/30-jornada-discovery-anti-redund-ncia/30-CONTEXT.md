# Phase 30: Jornada Discovery + Anti-redundância - Context

**Gathered:** 2026-06-30
**Status:** Ready for planning
**Mode:** Auto-generated (autonomous — recommendations accepted)

<domain>
## Phase Boundary

Jornada documento → processo → fluxograma sem redundâncias; analista entende o que ainda precisa de entrevista (Q1-Q10).

</domain>

<decisions>
## Implementation Decisions

### Re-análise seletiva (DOC-21)
- Botão "Re-analisar" por item na DocumentLibrary
- Usa `extracted_text` persistido — não exige re-upload
- `POST /api/processes/[id]/documents/[doc_id]/reanalyze` ou similar

### Anti-redundância upload (DOC-22)
- Detectar mesmo `file_name` + `file_size` no processo
- Bloquear com mensagem "Documento já enviado"
- Arquivo diferente com mesmo nome → substituir registro (upsert existente em insertDocument)

### Modos distintos (DOC-23)
- `new/page.tsx`: ícones/labels/cores claramente diferentes entre `import` e `doc`
- Nenhuma UI combina os dois modos

### Q1-Q10 pendentes (DOC-24)
- `DocumentCompletenessCard` estendido ou card separado para Q1-Q10
- CTA "Ir para Quick Scan" quando pendentes

### Claude's Discretion
- Mensagens de erro em pt-BR

</decisions>

<code_context>
## Existing Code Insights

- Phase 27-29 deliverables: DocumentLibrary, from-documents, generate-from-docs
- `completeness.ts` — extensível para Q1-Q10
- `documents` unique constraint `(process_id, file_name)`

</code_context>

<specifics>
- Anti-redundância também no DocumentUploader client-side antes de upload

</specifics>

<deferred>
None — milestone v2.5 completion phase

</deferred>
