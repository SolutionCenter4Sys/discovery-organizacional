# Phase 26 Research — Storage + Extração Unificada + Migration

**Researched:** 2026-06-30  
**Phase:** 26 — Storage + Extração Unificada + Migration  
**Confidence:** HIGH (npm registry + codebase brownfield)

---

## Standard Stack

### Storage (MinIO + AWS SDK v3)

| Component | Version | Purpose |
|-----------|---------|---------|
| MinIO | `minio/minio:latest` (pin em docker-compose) | S3-compatible object storage self-hosted |
| `@aws-sdk/client-s3` | ^3.1076.0 | Upload, download, head object |
| `@aws-sdk/s3-request-presigner` | ^3.1076.0 | Presigned GET URLs (Phase 27 download) |

**Padrão Orchestra:** singleton `getS3Client()` em `src/lib/storage/s3-client.ts` com `globalThis._s3Client` (mesmo padrão de `pool.ts` / `getOpenAI()`).

**file_key convention:** `processes/{processId}/{uuid}-{sanitizedFileName}` — nunca armazenar binário em PostgreSQL.

**MinIO docker-compose:**
```yaml
minio:
  image: minio/minio:latest
  command: server /data --console-address ":9001"
  environment:
    MINIO_ROOT_USER: ${S3_ACCESS_KEY}
    MINIO_ROOT_PASSWORD: ${S3_SECRET_KEY}
  ports:
    - "9000:9000"
    - "9001:9001"
  volumes:
    - minio_data:/data
```

Bucket default `orchestra-documents` criado via `mc` init container ou `ensureBucket()` no primeiro upload (Claude's discretion — preferir `ensureBucket` em s3-client para dev simples).

**Endpoint:** `S3_ENDPOINT=http://minio:9000` (Docker network) / `http://localhost:9000` (dev local).

### Extração unificada

| Package | Version | Purpose | serverExternalPackages |
|---------|---------|---------|------------------------|
| `mammoth` | ^1.12.0 | DOCX → texto plain | Sim (REQUIREMENTS + ROADMAP; puro JS mas alinhado a pdf-parse pattern) |
| `@plussub/srt-vtt-parser` | ^2.0.5 | VTT → cues → texto | Sim |
| `pdf-parse` | 1.1.1 (existente) | PDF → texto | Já listado |

**Módulo:** `src/lib/documents/extract-text.ts`

```typescript
export type SupportedMime =
  | "application/pdf"
  | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  | "text/plain"
  | "text/vtt";

export interface ExtractTextInput {
  buffer: Buffer;
  mimeType: SupportedMime;
  fileName: string;
}

export interface ExtractTextResult {
  text: string;
  ok: boolean;
  error?: string;
}
```

Switch exaustivo com `never` no default — delegar PDF para `extractPdfText` de `src/lib/pdf-extract.ts`, TXT para `buffer.toString("utf8")`, DOCX para mammoth, VTT para parser.

### Schema migration 019

```sql
-- db/migrations/019_documents_file_key.sql
ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS file_key TEXT,
  ADD COLUMN IF NOT EXISTS file_size INTEGER,
  ADD COLUMN IF NOT EXISTS mime_type TEXT;

CREATE INDEX IF NOT EXISTS idx_documents_file_key
  ON documents(process_id)
  WHERE file_key IS NOT NULL AND file_key != '';
```

Espelhar em `supabase/migrations/019_documents_file_key.sql`. `file_url` legado permanece — inserts existentes não quebram.

### Env vars + startup

| Variável | Obrigatória | Uso |
|----------|-------------|-----|
| `S3_ENDPOINT` | Sim (prod) | URL MinIO/S3 |
| `S3_BUCKET` | Sim | Bucket de documentos |
| `S3_ACCESS_KEY` | Sim | Credencial |
| `S3_SECRET_KEY` | Sim | Credencial |

Validação em `src/lib/storage/s3-env.ts` + `src/instrumentation.ts` (`register()` chama `validateS3Env()` no boot do servidor Node).

---

## Package Legitimacy Audit

| Package | Registry | Weekly DL | Last publish | Maintainer | Status |
|---------|----------|-----------|--------------|------------|--------|
| `mammoth@1.12.0` | npmjs.com/package/mammoth | ~5.6M | Mar 2026 | mwilliamson | [VERIFIED] |
| `@plussub/srt-vtt-parser@2.0.5` | npmjs.com/package/@plussub/srt-vtt-parser | ~12K | 2024 | plussub | [VERIFIED] |
| `@aws-sdk/client-s3@^3.1076` | npmjs.com/package/@aws-sdk/client-s3 | ~8M | Jun 2026 | aws-sdk-team | [VERIFIED] |
| `@aws-sdk/s3-request-presigner@^3.1076` | npmjs.com/package/@aws-sdk/s3-request-presigner | ~3M | Jun 2026 | aws-sdk-team | [VERIFIED] |

Nenhum pacote [ASSUMED] ou [SUS] — instalação autônoma permitida.

---

## Architectural Responsibility Map

| Tier | Module | Responsibility |
|------|--------|----------------|
| Infrastructure | `docker-compose.yml`, `db/migrations/019_*` | MinIO service, schema columns |
| Storage domain | `src/lib/storage/s3-client.ts`, `s3-env.ts` | S3 ops, env validation |
| Extraction domain | `src/lib/documents/extract-text.ts` | MIME → texto unificado |
| DB layer | `src/lib/db/flowchart-queries.ts` | `insertDocument` com file_key/size/mime |
| Config | `next.config.ts`, `README.md` | serverExternalPackages, env docs |
| Tests | `*.test.ts` junto aos módulos | Vitest unit + mock S3 |

**Não nesta fase:** rotas de biblioteca UI (Phase 27), presigned upload direto do browser, integração completa em todas as rotas de upload.

---

## Common Pitfalls

1. **DOCX como UTF-8** — nunca `buffer.toString("utf8")` para DOCX; usar mammoth (PITFALLS.md #1).
2. **VTT com timestamps** — parser deve retornar só falas, sem `-->` (PITFALLS.md #2).
3. **pdf-parse v2** — manter pin 1.1.1; não atualizar.
4. **Client bundle leak** — mammoth/vtt-parser só em server modules; grep `"use client"` paths.
5. **MinIO path-style** — `forcePathStyle: true` no S3Client para MinIO local.

---

## Don't Hand-Roll

- S3 protocol → AWS SDK v3
- DOCX ZIP/XML parsing → mammoth
- VTT cue parsing → @plussub/srt-vtt-parser (CONTEXT locked over custom regex in STACK.md v2.5 research)

---

## Sources

- `.planning/phases/26-storage-extra-o-unificada-migration/26-CONTEXT.md`
- `.planning/ROADMAP.md` Phase 26 success criteria
- `.planning/REQUIREMENTS.md` DOC-01 a DOC-05
- `npm show mammoth version` → 1.12.0
- `npm show @plussub/srt-vtt-parser version` → 2.0.5
- `src/lib/pdf-extract.ts`, `src/lib/db/flowchart-queries.ts`
