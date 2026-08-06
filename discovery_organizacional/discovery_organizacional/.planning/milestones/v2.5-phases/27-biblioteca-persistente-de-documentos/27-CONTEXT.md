# Phase 27: Biblioteca Persistente de Documentos - Context

**Gathered:** 2026-06-30
**Status:** Ready for planning
**Mode:** Auto-generated (autonomous smart discuss — recommendations accepted)

<domain>
## Phase Boundary

Analista consegue ver, baixar e auditar todos os documentos já carregados de um processo sem re-upload. Inclui API de listagem, download via presigned URL, redesign da aba Fontes com biblioteca, badges de origem nas respostas e score de completude Q11-Q20.

</domain>

<decisions>
## Implementation Decisions

### API de Documentos
- `GET /api/processes/[id]/documents` — lista com `file_name`, `uploaded_at`, `mime_type`, `file_size`, `has_extracted_text` (boolean derivado)
- `GET /api/processes/[id]/documents/[doc_id]/file` — redirect ou JSON com presigned URL (expiração configurável via env, default 15min)
- `requireAuth` + `assertProcessAccess` em todas as rotas
- Queries em `flowchart-queries.ts` ou novo `documents-queries.ts` se ficar grande

### Aba Fontes (UI)
- Redesign da step "docs" em `/processes/[id]` — biblioteca em tabela/cards acima do uploader
- Colunas: nome, tipo (ícone mime), data, tamanho, badge "Já analisado" quando `extracted_text` presente
- Botão download por linha — abre presigned URL em nova aba
- `DocumentUploader` permanece para novos uploads — não remover
- Reutilizar tokens `foursys-*` e componentes shadcn existentes

### Score de Completude
- Barra ou percentual na aba Fontes: Q11-Q20 respondidas vs total 10
- Diferenciar respostas com origem documento (`observations` contém `[Via documento:`) vs outras
- Reutilizar lógica de `completeness` se aplicável

### Origem nas Respostas
- Nas seções de respostas (Quick Scan / Resultados), exibir ícone FileText + tooltip com `observations` quando contém marcador de documento
- Não exigir abrir o documento para ver origem

### Integração Phase 26
- Upload routes devem passar a usar `storeDocumentFromBuffer` quando semantic pipeline
- Listagem lê `file_key` para habilitar download

### Claude's Discretion
- Layout tabela vs cards — preferir tabela compacta consistente com outras listas do app
- Presigned URL: retornar `{ url, expiresAt }` JSON e client abre window.open

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/components/processes/document-uploader.tsx` — upload + análise atual
- `src/app/processes/[id]/page.tsx` — step "docs" com DocumentUploader
- `src/lib/documents/store-document-from-buffer.ts` — persistência Phase 26
- `src/lib/storage/s3-client.ts` — `getPresignedDownloadUrl`
- `src/lib/db/flowchart-queries.ts` — `insertDocument`, listagem parcial
- `src/lib/supabase-queries.ts` — padrão fetch client

### Established Patterns
- API routes finas + queries.ts
- Vitest para rotas (`route.test.ts`)
- Badge shadcn + lucide icons

### Integration Points
- `supabase-queries.ts` — adicionar `getProcessDocuments`, `getDocumentDownloadUrl`
- Step docs no process page — componente `DocumentLibrary` extraído

</code_context>

<specifics>
## Specific Ideas

- Badge "Já analisado" em verde com CheckCircle2
- Download com ícone Download — desabilitado se sem `file_key`
- Score: "8/10 perguntas operacionais respondidas via documentos"

</specifics>

<deferred>
## Deferred Ideas

- Re-análise por documento (Phase 30)
- Gerar fluxograma da Fontes (Phase 29)

</deferred>
