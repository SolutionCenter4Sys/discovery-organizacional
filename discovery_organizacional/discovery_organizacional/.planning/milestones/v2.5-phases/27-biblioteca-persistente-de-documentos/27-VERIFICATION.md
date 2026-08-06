# Phase 27 Verification Report

**Phase:** 27 — Biblioteca Persistente de Documentos  
**Verified:** 2026-06-30  
**Status:** PASSED  
**Plans:** 4/4 complete (27-01 through 27-04)

---

## Summary

| Category | Checked | Passed | Failed |
|----------|---------|--------|--------|
| Truths (must_haves) | 16 | 16 | 0 |
| Artifacts (L1+L2) | 10 | 10 | 0 |
| Key links (L3) | 6 | 6 | 0 |
| Requirements | 5 | 5 | 0 |
| Unit tests (phase 27) | 10 files | 32 pass | 0 |

**Verdict: PASSED** — Biblioteca persistente, download presigned, upload wiring, UI Fontes e badge de origem implementados.

---

## Plan 27-01: Queries + GET list + presigned download

| Truth | Status | Evidence |
|-------|--------|----------|
| GET list com metadados + has_extracted_text | PASS | `listProcessDocumentsLibrary` + route GET |
| GET file retorna `{ url, expiresAt }` | PASS | `[doc_id]/file/route.ts` |
| requireAuth + assertProcessAccess | PASS | Ambas rotas |
| Download bloqueado sem file_key (422) | PASS | route.test.ts |

**Tests:** documents-queries (3), documents route (3), file route (3), s3-env presign (3) — 12/12 passed

---

## Plan 27-02: storeDocumentFromBuffer wiring

| Truth | Status | Evidence |
|-------|--------|----------|
| upload-document semantic → storeDocumentFromBuffer | PASS | `persistSemanticDocument()` |
| document-analysis MIME suportado → storeDocumentFromBuffer | PASS | route.ts + resolveSupportedMime |
| Imagens mantêm insertDocument sem file_key | PASS | branch isImageMimeType |
| insertDocument removido de PDF/DOCX/TXT suportados | PASS | route.test.ts |

**Tests:** upload-document (7), document-analysis (1) — 8/8 passed

---

## Plan 27-03: DocumentLibrary + Fontes + completude

| Truth | Status | Evidence |
|-------|--------|----------|
| Aba Fontes com tabela biblioteca acima do uploader | PASS | page.tsx + DocumentLibrary |
| Badge Já analisado / Aguardando análise | PASS | DocumentStatusBadge |
| Download presigned window.open | PASS | DocumentLibrary handleDownload |
| Score Q11–Q20 via documentos | PASS | DocumentCompletenessCard |
| Bloqueio re-análise mesmo file_name | PASS | DocumentUploader existingDocuments |

**Tests:** completeness (3), document-library-format (3) — 6/6 passed

---

## Plan 27-04: ResponseOriginBadge

| Truth | Status | Evidence |
|-------|--------|----------|
| Ícone FileText com marcador `[Via documento:` | PASS | ResponseOriginBadge |
| Tooltip/title com observations | PASS | formatDocumentOriginTooltip |
| Sem ícone sem marcador | PASS | process-responses.test.tsx |
| Bloco Obs preservado | PASS | process-responses.tsx |

**Tests:** document-origin (3), process-responses (3) — 6/6 passed

---

## Requirements Traceability

| ID | Description | Status |
|----|-------------|--------|
| DOC-06 | Listagem autenticada de documentos | PASS |
| DOC-07 | UI biblioteca na aba Fontes | PASS |
| DOC-08 | Badge análise + bloqueio re-análise | PASS |
| DOC-09 | Origem documental nas respostas | PASS |
| DOC-10 | Download presigned autenticado | PASS |

---

## Test Run (2026-06-30)

```
npx vitest run \
  src/lib/db/documents-queries.test.ts \
  src/lib/storage/s3-env.test.ts \
  src/app/api/processes/[id]/documents/route.test.ts \
  src/app/api/processes/[id]/documents/[doc_id]/file/route.test.ts \
  src/app/api/processes/[id]/flowchart/upload-document/route.test.ts \
  src/app/api/document-analysis/route.test.ts \
  src/lib/completeness.test.ts \
  src/lib/document-origin.test.ts \
  src/components/processes/document-library.test.tsx \
  src/components/processes/process-responses.test.tsx

Test Files  10 passed (10)
Tests       32 passed (32)
```

**Nota:** `npm test` completo reporta falhas pré-existentes fora do escopo da fase (migrate.test, spikes, flowchart).

---

## Files Created/Modified (Phase 27 scope)

**Created:**  
`src/lib/db/documents-queries.ts`, `documents-queries.test.ts`  
`src/app/api/processes/[id]/documents/route.ts`, `route.test.ts`  
`src/app/api/processes/[id]/documents/[doc_id]/file/route.ts`, `route.test.ts`  
`src/app/api/document-analysis/route.test.ts`  
`src/lib/documents/resolve-supported-mime.ts`  
`src/lib/document-origin.ts`, `document-origin.test.ts`  
`src/lib/completeness.test.ts`  
`src/components/processes/document-library.tsx`, `document-library-format.ts`, `document-library.test.tsx`  
`src/components/processes/document-completeness-card.tsx`  
`src/components/processes/response-origin-badge.tsx`  
`src/components/processes/process-responses.test.tsx`

**Modified:**  
`src/types/index.ts`, `src/lib/storage/s3-env.ts`, `s3-env.test.ts`  
`src/lib/completeness.ts`, `src/lib/supabase-queries.ts`  
`src/app/api/processes/[id]/flowchart/upload-document/route.ts`, `route.test.ts`  
`src/app/api/document-analysis/route.ts`  
`src/app/processes/[id]/page.tsx`  
`src/components/processes/document-uploader.tsx`  
`src/components/processes/process-responses.tsx`

---

*Verifier: gsd-executor (phase 27 complete)*
