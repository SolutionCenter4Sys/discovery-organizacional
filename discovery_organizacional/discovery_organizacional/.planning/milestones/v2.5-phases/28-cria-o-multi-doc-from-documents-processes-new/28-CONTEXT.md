# Phase 28: Criação Multi-doc (from-documents + /processes/new) - Context

**Gathered:** 2026-06-30
**Status:** Ready for planning
**Mode:** Auto-generated (autonomous — recommendations accepted)

<domain>
## Phase Boundary

Analista cria processo + prefill Q11-Q20 a partir de um ou mais documentos em uma única sessão via `POST /api/processes/from-documents` e modo "doc" em `/processes/new`.

</domain>

<decisions>
## Implementation Decisions

### API Orquestrador
- `POST /api/processes/from-documents` — multipart FormData com `files[]`, `name?`, `campaign_id?`
- Fluxo: criar processo → para cada arquivo `storeDocumentFromBuffer` → `document-analysis` / prefill Q11-Q20
- Nunca retornar 201 com prefill incompleto — aguardar todas as análises
- `requireAuth` roles admin/analista

### UI new/page.tsx
- Novo modo `doc` em MODES — ícone FileUp/Layers, distinto de `import` (visual)
- FileList state multi-arquivo; aceita PDF, DOCX, TXT, VTT
- Campo nome pré-preenchido com `analysis.process_name` do primeiro doc
- `ImportProgressOverlay` para progresso síncrono (reutilizar hook `useImportProgressUi`)
- Após sucesso → redirect `/processes/[id]?tab=docs` ou step Fontes

### Multi-doc
- Processar arquivos em sequência com progresso por arquivo
- Consolidar `process_name` do doc com maior confidence ou primeiro

### Claude's Discretion
- NDJSON stream opcional como upload-document (`stream=1`) para UX consistente

</decisions>

<code_context>
## Existing Code Insights

- `src/app/processes/new/page.tsx` — MODES import/manual/ai/miro
- `src/app/api/processes/from-import/route.ts` — padrão similar para import visual
- `src/lib/documents/store-document-from-buffer.ts`
- `ImportProgressOverlay` + `useImportProgressUi`
- `document-analysis` route existente

</code_context>

<specifics>
- Label modo doc: "Criar a partir de documentos" — semântico/Q&A
- Import mode mantém label "Importar fluxo existente"

</specifics>

<deferred>
- Conflito multi-doc (Phase 29)
- Anti-redundância re-upload (Phase 30)

</deferred>
