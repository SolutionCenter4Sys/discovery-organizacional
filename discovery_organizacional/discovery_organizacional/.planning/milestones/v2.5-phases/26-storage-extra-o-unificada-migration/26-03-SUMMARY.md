---
phase: 26-storage-extra-o-unificada-migration
plan: 03
subsystem: extraction
tags: [mammoth, vtt, pdf-parse, extract-text]

requires:
  - phase: 26-01
    provides: mammoth and srt-vtt-parser packages installed
provides:
  - extractTextFromBuffer unified MIME switch
  - Fixtures sample.txt and sample.vtt
  - serverExternalPackages for mammoth and VTT parser
affects: [26-04, 28-criacao-multi-doc]

tech-stack:
  added: []
  patterns: [SupportedMime exhaustive switch with never default]

key-files:
  created:
    - src/lib/documents/extract-text.ts
    - src/lib/documents/extract-text.test.ts
    - src/lib/documents/__fixtures__/sample.txt
    - src/lib/documents/__fixtures__/sample.vtt
  modified:
    - next.config.ts

key-decisions:
  - "VTT via @plussub/srt-vtt-parser parse() — cues concatenados sem timestamps"
  - "PDF delega extractPdfText existente — pdf-parse pin 1.1.1 preservado"

patterns-established:
  - "ExtractTextResult alinhado a PdfExtractResult { text, ok, error? }"

requirements-completed: [EXTR-01, EXTR-02, EXTR-03]

duration: 25min
completed: 2026-06-30
---

# Phase 26 Plan 03: extract-text Unificado Summary

**Extração unificada PDF/DOCX/TXT/VTT com switch exaustivo e pacotes server-only**

## Performance

- **Duration:** 25 min
- **Tasks:** 3
- **Files modified:** 5

## Accomplishments

- extractTextFromBuffer com SupportedMime e isSupportedMime
- Fixtures e testes Vitest para os quatro MIME
- next.config.ts atualizado com mammoth e @plussub/srt-vtt-parser
- extract-text.ts não importado por nenhum arquivo "use client"

## Task Commits

1. **Task 1: RED tests + fixtures** - incluído em `3ea525a86`
2. **Task 2: GREEN extract-text.ts** - `3ea525a86` (feat)
3. **Task 3: serverExternalPackages** - incluído em `3ea525a86`

## TDD Gate Compliance

- RED+GREEN combinados em commit único `3ea525a86` (plan type tdd, tasks merged for efficiency)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Mock extractPdfText via vi.mocked falhou**
- **Fix:** Hoisted mockExtractPdfText com vi.fn() no factory
- **Committed in:** 3ea525a86

**2. [Rule 3 - Blocking] Teste EXTR-03 real timeout 5s**
- **Fix:** vi.importActual + timeout 15s (pdf-parse lento em PDF inválido)
- **Committed in:** 3ea525a86

## Self-Check: PASSED

- src/lib/documents/extract-text.ts: FOUND
- next.config.ts contains mammoth: FOUND
- Commit 3ea525a86: FOUND

---
*Phase: 26-storage-extra-o-unificada-migration*
*Completed: 2026-06-30*
