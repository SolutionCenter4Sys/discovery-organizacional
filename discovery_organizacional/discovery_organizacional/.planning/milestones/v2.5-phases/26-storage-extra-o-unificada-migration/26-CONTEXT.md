# Phase 26: Storage + Extração Unificada + Migration - Context

**Gathered:** 2026-06-30
**Status:** Ready for planning
**Mode:** Auto-generated (infrastructure phase — discuss skipped)

<domain>
## Phase Boundary

A plataforma consegue armazenar arquivos binários fora do PostgreSQL (MinIO via S3-compatible client) e extrair texto de PDF, DOCX, TXT e VTT de forma unificada e testável. Inclui migration de schema (`file_key`, `file_size`, `mime_type`), variáveis S3 documentadas e `serverExternalPackages` atualizado.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion
All implementation choices are at Claude's discretion — pure infrastructure phase. Follow ROADMAP success criteria, REQUIREMENTS DOC-01 a DOC-05, and existing codebase conventions.

### Storage
- MinIO self-hosted via Docker Compose com `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`
- Banco armazena apenas `file_key` (string), `file_size`, `mime_type` — nunca binário `bytea`
- Singleton em `src/lib/storage/s3-client.ts` com upload, download e presigned URL
- Validar body size limit no ambiente standalone antes de decidir presigned vs Route Handler direto

### Extração
- Módulo unificado `src/lib/documents/extract-text.ts` com switch exaustivo sobre `SupportedMime`
- `mammoth ^1.12.0` para DOCX, `@plussub/srt-vtt-parser ^2.0.5` para VTT
- PDF e TXT reutilizam lógica existente onde possível (`pdf-parse`, texto plano)
- Ambos pacotes em `serverExternalPackages` — nunca no bundle client

### Migration
- Nova migration `019_documents_file_key.sql` em `db/migrations/` (espelhar em `supabase/migrations/`)
- `file_url` legado pode permanecer nullable ou ser deprecado gradualmente — não quebrar inserts existentes

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/app/api/processes/[id]/flowchart/upload-document/route.ts` — upload semântico atual grava `extracted_text` via `insertDocument` sem binário
- `src/lib/import/import-engine.ts` — `runImport` para PDF/imagem/TXT
- `src/lib/db/flowchart-queries.ts` — `insertDocument`
- `db/migrations/001_initial_schema.sql` — tabela `documents` com `file_name`, `file_url`, `extracted_text`
- `docker-compose.yml` — apenas frontend hoje; MinIO a adicionar
- `next.config.ts` — `serverExternalPackages` já lista `pdf-parse`, `sharp`, etc.

### Established Patterns
- Migrations numeradas em `db/migrations/` + espelho `supabase/migrations/`
- Route handlers com `requireAuth`, `runtime = "nodejs"`
- Testes Vitest colocados junto às rotas (`route.test.ts`)

### Integration Points
- `insertDocument` em flowchart-queries precisará aceitar `file_key`, `file_size`, `mime_type`
- Upload routes (`upload-document`, `from-import`) eventualmente usarão storage client (fases posteriores podem integrar; fase 26 entrega fundação)
- Variáveis `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` no README e validação no startup

</code_context>

<specifics>
## Specific Ideas

- `npm install mammoth @plussub/srt-vtt-parser @aws-sdk/client-s3 @aws-sdk/s3-request-presigner`
- MinIO no docker-compose com bucket default e credenciais via `.env`
- Testes unitários para `extract-text.ts` com fixtures mínimas (TXT, mock DOCX/VTT)

</specifics>

<deferred>
## Deferred Ideas

- Integração completa de upload routes com MinIO (pode ser parcial nesta fase — foco em client + migration + extract-text testável)
- Presigned URL upload flow (depende de validação body size)
- UI de biblioteca de documentos (Phase 27)

</deferred>
