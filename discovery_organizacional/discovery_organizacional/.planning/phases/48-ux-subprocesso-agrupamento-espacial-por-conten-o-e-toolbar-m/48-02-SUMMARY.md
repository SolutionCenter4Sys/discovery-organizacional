---
phase: 48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m
plan: 02
subsystem: ui
tags: [flowchart, reactflow, subprocess, accent-color, vitest]
requires:
  - phase: 48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m
    provides: "Contrato `accent_color`, presets e helper visual seguro do Plan 48-01"
provides:
  - "Chrome minimal do SubprocessNode com strip 3px e sem métricas/PA no box"
  - "Swatches + reset de cor na toolbar e no painel de subprocesso"
  - "Persistência imediata de `accent_color` no canvas somente para presets permitidos ou reset"
affects: [phase-48, subprocess-node, flowchart-editor, subprocess-property-panel]
tech-stack:
  added: []
  patterns:
    - "UI escreve apenas presets de `SUBPROCESS_ACCENT_PRESETS` ou remove `accent_color` no reset"
    - "Canvas reforça que cor custom só altera nós `subprocess` e não toca Mermaid"
key-files:
  created:
    - .planning/phases/48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m/48-02-SUMMARY.md
  modified:
    - src/components/processes/flowchart/editor/node-types/subprocess-node.tsx
    - src/components/processes/flowchart/editor/subprocess-property-panel.tsx
    - src/components/processes/flowchart/editor/canvas.tsx
key-decisions:
  - "Manter métricas e PA exclusivamente no painel Grupo de automação; o box fica só com ícone, título e conteúdo."
  - "Reset remove `accent_color` do JSON em vez de gravar valor vazio ou token CSS."
  - "Canvas valida presets antes de persistir cor do painel, preservando T-48-04/T-48-05."
patterns-established:
  - "Subprocess color controls are local to subprocess UI surfaces and persist through `setNodes`."
  - "Selection remains visually governed by `--c-accent` through `resolveSubprocessBoxStyle`."
requirements-completed: [UX-SUB-01, UX-SUB-02, UX-SUB-03]
duration: 7min
completed: 2026-07-10
visual_verification: human_needed
---

# Phase 48 Plan 02: Subprocess Chrome + Color Controls Summary

**Subprocessos agora usam chrome minimal com accent strip e presets de cor sincronizados entre toolbar, painel e draft React Flow.**

## Performance

- **Duration:** 7 min
- **Started:** 2026-07-10T17:48:00Z
- **Completed:** 2026-07-10T17:54:53Z
- **Tasks:** 2 implemented + 1 checkpoint deferred
- **Files modified:** 4

## Accomplishments

- `SubprocessNode` removeu barra sólida, chip PA e faixa de métricas do box; agora usa strip esquerdo de 3px, radius 10, borda 1.5px e seleção `--c-accent` via `resolveSubprocessBoxStyle`.
- Toolbar do subprocesso ganhou 8 swatches de `SUBPROCESS_ACCENT_PRESETS` e reset "Padrão", gravando `accent_color` ou removendo o campo.
- `SubprocessPropertyPanel` ganhou seção "Cor do bloco" com os mesmos presets/reset e manteve métricas/PA no painel.
- `canvas.tsx` persiste a cor imediatamente via `setNodes`, aceitando apenas presets conhecidos ou `undefined`, e só em nós `subprocess`.

## Task Commits

1. **Task 1: Redesign chrome SubprocessNode + swatches na toolbar** — `cda6f868e` (`feat`)
2. **Task 2: Espelhar cor no painel + wiring canvas** — `f679bcc30` (`feat`)

## Verification

- `npx vitest run src/lib/flowchart/subprocess-visual-style.test.ts src/lib/flowchart/migrate-reactflow-json.test.ts` — 25 passed após Task 1.
- `npx vitest run src/lib/flowchart/subprocess-visual-style.test.ts src/lib/flowchart/migrate-reactflow-json.test.ts` — 25 passed após Task 2.
- `ReadLints` em `subprocess-node.tsx`, `subprocess-property-panel.tsx` e `canvas.tsx` — sem erros.
- `rg` confirmou gravação/remoção de `accent_color` apenas nos arquivos de UI previstos.
- `reactflow-to-mermaid.ts` não foi alterado.

## Human UAT Checkpoint

Status: `human_needed` conforme override do orquestrador. A implementação está completa; validação visual deve ser feita pelo parent/user.

Checklist de verificação:

1. Abrir um processo com fluxograma; selecionar um nó subprocesso.
2. Confirmar: header sem barra sólida/border-bottom; sem chip PA nem faixa de métricas no box; strip 3px à esquerda; borda mais fina (1.5) e radius ~10.
3. Clicar swatches na toolbar — border/fill mudam; Reset volta aos tokens CSS.
4. Abrir Link2 — métricas e PA ainda no painel; seção Cor do bloco espelha a escolha; trocar cor no painel atualiza o canvas.
5. Recarregar a página (ou forçar reload do draft) — cor persiste.
6. Selecionar o nó — anel/borda de seleção laranja (`--c-accent`) por cima da cor custom.
7. Export/preview Mermaid (se disponível) — subprocesso sem cor custom (classDef padrão).

## Files Created/Modified

- `src/components/processes/flowchart/editor/node-types/subprocess-node.tsx` — chrome minimal, strip, swatches/reset e uso de helper visual.
- `src/components/processes/flowchart/editor/subprocess-property-panel.tsx` — seção "Cor do bloco" sincronizada com o node.
- `src/components/processes/flowchart/editor/canvas.tsx` — callback de persistência de `accent_color` para subprocessos e import movido para o topo.
- `.planning/phases/48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m/48-02-SUMMARY.md` — registro de execução.

## Decisions Made

- O painel chama `onAccentColorChange` imediatamente, sem esperar "Salvar grupo", para manter toolbar, painel e autosave em sincronia.
- O reset apaga `accent_color` com `delete`, evitando persistir string vazia, `null` ou token CSS.
- O callback do canvas ignora qualquer cor fora de `SUBPROCESS_ACCENT_PRESETS`, mesmo que o painel passe um valor inesperado.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Enforced preset allowlist in canvas callback**
- **Found during:** Task 2
- **Issue:** O plano exigia "Only write preset hex or undefined", mas o callback público do painel poderia receber uma string arbitrária se usado incorretamente no futuro.
- **Fix:** `setSubprocessAccentColor` valida contra `SUBPROCESS_ACCENT_PRESETS` e ignora valores fora da lista.
- **Files modified:** `src/components/processes/flowchart/editor/canvas.tsx`
- **Verification:** Vitest helper suite passou; `rg` confirmou gravação restrita de `accent_color`.
- **Committed in:** `f679bcc30`

**2. [Rule 2 - Project Rule] Moved inline import to module top**
- **Found during:** Task 2
- **Issue:** `canvas.tsx` tinha import de `scheduleFitViewOnLoad` após `EditorCanvas`, contrariando regra workspace de imports no topo.
- **Fix:** Import movido para o bloco superior enquanto o arquivo era editado.
- **Files modified:** `src/components/processes/flowchart/editor/canvas.tsx`
- **Verification:** `ReadLints` sem erros.
- **Committed in:** `f679bcc30`

**Total deviations:** 2 auto-fixed (2 missing critical/project rule).  
**Impact on plan:** Sem mudança de escopo; ambos reforçam regras já exigidas.

## Issues Encountered

- A primeira tentativa de timestamp com `Get-Date -AsUTC` falhou nesta versão do PowerShell; repetido com `(Get-Date).ToUniversalTime()`.
- Um comando combinado de `gsd-sdk` + `rg` ficou em background; foi encerrado e a varredura foi refeita com a ferramenta `rg` dedicada, limitada aos arquivos modificados.
- O worktree já tinha mudanças/untracked não relacionadas; os commits stagearam somente os arquivos do plano.

## Known Stubs

None. A varredura de `TODO`, `FIXME`, `placeholder`, `coming soon` e `not available` nos arquivos modificados não encontrou stubs bloqueantes.

## Threat Flags

None. Não houve novos endpoints, schema, acesso a arquivos ou alteração em fronteira de rede/auth; a nova superfície é apenas UI click -> `setNodes` -> JSON já coberta por T-48-04/T-48-05.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan 48-02 está implementado. Próximo passo é UAT visual humana usando o checklist acima; não há bloqueio técnico conhecido para o parent aprovar ou abrir ajustes visuais.

## Self-Check: PASSED

- SUMMARY encontrado em `.planning/phases/48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m/48-02-SUMMARY.md`.
- Commits `cda6f868e` e `f679bcc30` encontrados no histórico.
- Arquivos modificados `subprocess-node.tsx`, `subprocess-property-panel.tsx` e `canvas.tsx` encontrados.

---
*Phase: 48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m*
*Completed: 2026-07-10*
