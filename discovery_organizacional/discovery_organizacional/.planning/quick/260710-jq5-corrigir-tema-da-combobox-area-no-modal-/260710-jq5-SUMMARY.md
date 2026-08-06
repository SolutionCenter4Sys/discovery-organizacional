---
phase: 260710-jq5
plan: 01
subsystem: ui
tags: [select, dark-theme, colorScheme, native-option, process-metadata]

requires: []
provides:
  - "Select Área com colorScheme dark + option inline styles (#1F2547 / #c8cfe8 / #e8ecf8)"
affects: []

tech-stack:
  added: []
  patterns:
    - "Native <select> dark popup via colorScheme + option inline hex styles (step-volume-card pattern)"

key-files:
  created: []
  modified:
    - src/components/processes/process-metadata-editor.tsx
    - src/app/processes/new/page.tsx

key-decisions:
  - "Reutilizar exatamente o padrão de step-volume-card.tsx — sem Select customizado"

patterns-established:
  - "Native select dark options: colorScheme dark + background #1F2547 + text #c8cfe8/#e8ecf8"

requirements-completed: [QUICK-260710-jq5]

duration: 3min
completed: 2026-07-10
---

# Phase 260710-jq5 Plan 01: Tema dark do select Área Summary

**Selects nativos de Área (modal Editar + Novo processo) com `colorScheme: dark` e options `#1F2547` / `#c8cfe8` / `#e8ecf8`, espelhando `step-volume-card.tsx`.**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-07-10T17:17:01Z
- **Completed:** 2026-07-10T17:18:30Z
- **Tasks:** 1/2 (Task 1 done; Task 2 human-verify pending)
- **Files modified:** 2

## Accomplishments

- Modal Editar processo: `<select id="process-area">` com tema dark nas options
- Página Novo processo: `<select id="area">` com o mesmo padrão
- Nenhum componente Select customizado criado

## Task Commits

1. **Task 1: Aplicar tema dark nas options do select Área** - `f80ffbf7a` (fix)
2. **Task 2: Confirmar legibilidade do dropdown no modal** - pending (checkpoint:human-verify)

**Plan metadata:** not committed (orchestrator handles docs)

## Files Created/Modified

- `src/components/processes/process-metadata-editor.tsx` — `colorScheme: "dark"` + option inline styles no select Área
- `src/app/processes/new/page.tsx` — mesmo fix no select Área (opcional)

## Decisions Made

- None - followed plan as specified (padrão canônico de `step-volume-card.tsx`)

## Deviations from Plan

- **Task 1 follow-up:** inline styles em `<option>` + `colorScheme: dark` **não funcionam** no Chrome/Edge Windows (popup nativo ignora CSS). Após feedback "ta igual", substituímos por `ThemedSelect` (`DropdownMenu` + `RadioGroup`) em `src/components/ui/themed-select.tsx` — commit `8e6ef42b3`.

## Issues Encountered

- Padrão canônico de `step-volume-card` falhou no browser do usuário (Windows). Fix real: dropdown customizado.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Task 1 código commitado e verificado via grep (`colorScheme` + `#1F2547` nos dois arquivos)
- **Human visual verification pending (Task 2):** abrir modal Editar processo → expandir Área; opcionalmente `/processes/new` → Área. Esperado: fundo escuro legível. Resume signal: `approved` ou descrever issues.

## Self-Check: PASSED

- FOUND: `src/components/processes/process-metadata-editor.tsx` (colorScheme + #1F2547)
- FOUND: `src/app/processes/new/page.tsx` (colorScheme + #1F2547)
- FOUND: commit `f80ffbf7a`

---
*Phase: 260710-jq5*
*Completed: 2026-07-10 (Task 1 only; human-verify pending)*
