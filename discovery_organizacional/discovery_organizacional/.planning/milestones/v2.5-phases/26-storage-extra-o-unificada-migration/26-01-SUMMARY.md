---
phase: 26-storage-extra-o-unificada-migration
plan: 01
subsystem: infra
tags: [minio, s3, migration, docker, mammoth]

requires: []
provides:
  - Migration 019 with file_key, file_size, mime_type
  - MinIO service in docker-compose
  - S3 env validation at Next.js boot
  - npm deps for storage and extraction
affects: [26-02, 26-03, 27-biblioteca]

tech-stack:
  added: [mammoth, @plussub/srt-vtt-parser, @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, minio/minio]
  patterns: [S3 env validation via instrumentation.ts, migration mirrored db+supabase]

key-files:
  created:
    - db/migrations/019_documents_file_key.sql
    - supabase/migrations/019_documents_file_key.sql
    - src/lib/storage/s3-env.ts
    - src/lib/storage/s3-env.test.ts
    - src/instrumentation.ts
  modified:
    - package.json
    - package-lock.json
    - docker-compose.yml
    - README.md

key-decisions:
  - "Dev boot permite S3_SKIP_VALIDATION=1; produção exige quatro vars S3"
  - "MinIO credenciais compartilham S3_ACCESS_KEY/S3_SECRET_KEY via env_file"

patterns-established:
  - "validateS3Env/getS3Config espelha getOrganizationId de org/context.ts"

requirements-completed: [STOR-03]

duration: 25min
completed: 2026-06-30
---

# Phase 26 Plan 01: Infra MinIO + Migration 019 Summary

**MinIO no Docker Compose, migration 019 para file_key e validação S3 no boot do Next.js**

## Performance

- **Duration:** 25 min
- **Started:** 2026-06-30T15:20:00Z
- **Completed:** 2026-06-30T15:45:00Z
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments

- Dependências mammoth, VTT parser e AWS SDK instaladas
- Migration 019 espelhada em db/ e supabase/
- Serviço MinIO com volume persistido e portas 9000/9001
- README documenta variáveis S3 e seção MinIO
- validateS3Env testado; instrumentation.ts registrado

## Task Commits

1. **Task 1: Instalar dependências npm** - `ef91f5fb9` (chore)
2. **Task 2: Migration 019 e MinIO** - `452bcf4bf` (feat)
3. **Task 3: README e validação S3** - `de5ed7374` (feat)

## Files Created/Modified

- `db/migrations/019_documents_file_key.sql` - DDL file_key, file_size, mime_type
- `docker-compose.yml` - serviço minio + volume minio_data
- `src/lib/storage/s3-env.ts` - getS3Config e validateS3Env
- `src/instrumentation.ts` - hook register() no boot

## Decisions Made

- Em dev, vars S3 ausentes não bloqueiam boot (exceto produção)
- S3_SKIP_VALIDATION=1 documentado para testes sem MinIO

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Teste getS3Config comparava chaves erradas**
- **Found during:** Task 3
- **Issue:** expect(getS3Config()).toEqual(S3_VARS) usava nomes de env vars
- **Fix:** Assert com shape { endpoint, bucket, accessKey, secretKey }
- **Files modified:** src/lib/storage/s3-env.test.ts
- **Committed in:** de5ed7374

## Issues Encountered

- npm install inicial sem package.json completo no shell path — corrigido reinstalando no workspace correto

## User Setup Required

Configure no `.env`:
- `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`
- `docker compose up minio` para dev local

## Next Phase Readiness

- Schema e env prontos para s3-client.ts (26-02) e extract-text.ts (26-03)

## Self-Check: PASSED

- db/migrations/019_documents_file_key.sql: FOUND
- src/lib/storage/s3-env.ts: FOUND
- Commits ef91f5fb9, 452bcf4bf, de5ed7374: FOUND

---
*Phase: 26-storage-extra-o-unificada-migration*
*Completed: 2026-06-30*
