---
phase: 26
slug: storage-extra-o-unificada-migration
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-06-30
---

# Phase 26 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- src/lib/storage/ src/lib/documents/` |
| **Full suite command** | `npm test -- src/lib/storage/ src/lib/documents/` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test -- src/lib/storage/ src/lib/documents/`
- **After every plan wave:** Run `npm test -- src/lib/storage/ src/lib/documents/`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 26-01-01 | 01 | 1 | STOR-03 | T-26-SC | N/A | unit | `npm ls mammoth @plussub/srt-vtt-parser @aws-sdk/client-s3 --depth=0` | ✅ | ⬜ pending |
| 26-01-02 | 01 | 1 | STOR-03 | — | N/A | unit | `node -e "const fs=require('fs');process.exit(fs.existsSync('db/migrations/019_documents_file_key.sql')?0:1)"` | ❌ W0 | ⬜ pending |
| 26-01-03 | 01 | 1 | STOR-03 | T-26-01 | S3 secrets not logged | unit | `npm test -- src/lib/storage/s3-env.test.ts` | ❌ W0 | ⬜ pending |
| 26-02-01 | 02 | 2 | STOR-01 | T-26-05 | Sanitized file keys | unit | `npm test -- src/lib/storage/s3-client.test.ts` | ❌ W0 | ⬜ pending |
| 26-02-02 | 02 | 2 | STOR-01, STOR-03 | — | N/A | unit | `npm test -- src/lib/documents/store-document.test.ts` | ❌ W0 | ⬜ pending |
| 26-02-03 | 02 | 2 | STOR-01 | — | N/A | unit | `npm test -- src/lib/documents/store-document.test.ts -t PDF` | ❌ W0 | ⬜ pending |
| 26-03-01 | 03 | 2 | EXTR-01, EXTR-02, EXTR-03 | — | N/A | unit | `node -e "const fs=require('fs');process.exit(fs.existsSync('src/lib/documents/extract-text.test.ts')?0:1)"` | ❌ W0 | ⬜ pending |
| 26-03-02 | 03 | 2 | EXTR-01, EXTR-02, EXTR-03 | T-26-09 | Server-only parsers | unit | `npm test -- src/lib/documents/extract-text.test.ts` | ❌ W0 | ⬜ pending |
| 26-03-03 | 03 | 2 | EXTR-03 | — | N/A | unit | `npm test -- src/lib/documents/extract-text.test.ts -t pdf` | ❌ W0 | ⬜ pending |
| 26-04-01 | 04 | 3 | EXTR-04 | — | N/A | unit | `npm test -- src/lib/documents/store-document-from-buffer.test.ts` | ❌ W0 | ⬜ pending |
| 26-04-02 | 04 | 3 | EXTR-04, STOR-01 | — | N/A | integration | `npm test -- src/lib/documents/store-document-from-buffer.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing Vitest infrastructure covers all phase requirements. Wave 0 creates test files alongside implementation (standard colocated `*.test.ts` pattern).

- [ ] `src/lib/storage/s3-env.test.ts`
- [ ] `src/lib/storage/s3-client.test.ts`
- [ ] `src/lib/documents/extract-text.test.ts` + fixtures
- [ ] `src/lib/documents/store-document.test.ts`
- [ ] `src/lib/documents/store-document-from-buffer.test.ts`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| MinIO E2E upload real | STOR-01 | CI usa mocks S3 | `docker compose up minio -d`; upload via storeDocumentWithBinary com S3_SKIP_VALIDATION unset |

*Automated tests prove domínio com mocks; E2E MinIO é opcional homologação.*

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 15s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
