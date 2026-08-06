# Phase 26 Verification Report

**Phase:** 26 — Storage + Extração Unificada + Migration  
**Verified:** 2026-06-30  
**Status:** PASSED  
**Plans:** 4/4 complete (26-01 through 26-04)

---

## Summary

| Category | Checked | Passed | Failed |
|----------|---------|--------|--------|
| Truths (must_haves) | 18 | 18 | 0 |
| Artifacts (L1+L2) | 12 | 12 | 0 |
| Key links (L3) | 8 | 8 | 0 |
| Requirements | 6 | 6 | 0 |
| Unit tests | 5 files | 5 pass | 0 |

**Verdict: PASSED** — All phase success criteria met at domain/library level. Upload routes not yet wired (deferred to Phase 27/28 per CONTEXT.md).

---

## Plan 26-01: Infra + Migration

| Truth | Status | Evidence |
|-------|--------|----------|
| MinIO sobe via docker-compose 9000/9001 | PASS | `docker-compose.yml` serviço `minio`, volume `minio_data` |
| Migration 019 file_key/file_size/mime_type | PASS | `db/migrations/019_documents_file_key.sql` + espelho supabase |
| README documenta S3 vars | PASS | README.md tabela + seção MinIO |
| Boot falha sem S3 em produção | PASS | `src/instrumentation.ts` → `validateS3Env()` |
| Deps instaladas pinadas | PASS | package.json: mammoth, @plussub/srt-vtt-parser, AWS SDK |

**Tests:** `src/lib/storage/s3-env.test.ts` — 4/4 passed

---

## Plan 26-02: S3 Client + storeDocument

| Truth | Status | Evidence |
|-------|--------|----------|
| Upload retorna file_key processes/{id}/{uuid}-name | PASS | `buildFileKey()` em s3-client.ts |
| insertDocument persiste file_key/size/mime | PASS | flowchart-queries.ts INSERT/ON CONFLICT |
| storeDocumentWithBinary atômico domínio | PASS | store-document.ts upload → insert |
| Presigned URL GET gerável | PASS | getPresignedDownloadUrl() + test mock |
| Sem bytea no banco | PASS | SQL só TEXT/INTEGER metadados |

**Tests:** s3-client.test.ts (5), store-document.test.ts (2) — all passed

---

## Plan 26-03: extract-text

| Truth | Status | Evidence |
|-------|--------|----------|
| PDF via extractPdfText | PASS | case application/pdf em extract-text.ts |
| DOCX via mammoth sem PK garbage | PASS | mammoth.extractRawText + test mock |
| VTT sem --> | PASS | parseVtt + fixture sample.vtt test |
| TXT UTF-8 plain | PASS | buffer.toString utf8 |
| Switch exaustivo never | PASS | default const _exhaustive: never |
| serverExternalPackages | PASS | next.config.ts mammoth + @plussub/srt-vtt-parser |

**Tests:** extract-text.test.ts — 8/8 passed (incl. EXTR-03 real pdf-parse ~4.5s)

**Boundary:** grep extract-text — zero imports em arquivos "use client" ✓

---

## Plan 26-04: storeDocumentFromBuffer

| Truth | Status | Evidence |
|-------|--------|----------|
| Extrai antes de persistir | PASS | extractTextFromBuffer first call |
| extracted_text = texto extraído | PASS | store-document-from-buffer.test.ts params |
| file_key + metadados mesma operação | PASS | integração TXT E2E test |

**Tests:** store-document-from-buffer.test.ts — 4/4 passed

---

## Requirements Traceability

| ID | Description | Status |
|----|-------------|--------|
| STOR-01 | Binários fora do PG via file_key | PASS |
| STOR-03 | MinIO + env S3 validado | PASS |
| EXTR-01 | PDF extraction unified | PASS |
| EXTR-02 | DOCX via mammoth | PASS |
| EXTR-03 | VTT parser limpo | PASS |
| EXTR-04 | extracted_text antes de IA | PASS (storeDocumentFromBuffer) |

---

## Deferred / Not in Phase Scope

- Rotas HTTP upload ainda não consomem storeDocumentFromBuffer (Phase 27/28)
- Presigned URL upload browser-side (body size validation pending)
- E2E MinIO real opcional — testes usam mocks AWS SDK

---

## Test Run (2026-06-30)

```
npm run test -- src/lib/storage/s3-env.test.ts \
  src/lib/storage/s3-client.test.ts \
  src/lib/documents/store-document.test.ts \
  src/lib/documents/extract-text.test.ts \
  src/lib/documents/store-document-from-buffer.test.ts

Test Files  5 passed (5)
Tests       23 passed (23)
```

---

## Commits

| Plan | Commits |
|------|---------|
| 26-01 | ef91f5fb9, 452bcf4bf, de5ed7374 |
| 26-02 | 41308ad2f, fd56c467c |
| 26-03 | 3ea525a86 |
| 26-04 | ad326b1f5 |

---

*Verifier: gsd-executor (phase 26 complete)*
