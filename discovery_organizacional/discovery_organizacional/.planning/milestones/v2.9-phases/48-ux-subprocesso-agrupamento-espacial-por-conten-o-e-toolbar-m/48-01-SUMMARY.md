---
phase: 48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m
plan: 01
subsystem: ui
tags: [flowchart, reactflow, subprocess, vitest, docs]
requires:
  - phase: 48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m
    provides: "Contexto travado de UX para subprocesso e accent color"
provides:
  - "Contrato `FlowNodeData.accent_color` opcional e allowlisted"
  - "Helper puro de presets e estilo visual de subprocesso"
  - "Documentação do contrato canvas-only sem Mermaid color mapping"
affects: [phase-48, subprocess-node, flowchart-editor, reactflow-json]
tech-stack:
  added: []
  patterns:
    - "Valores de cor entram no style inline só após validação #RRGGBB"
    - "Seleção visual usa `--c-accent` acima do fill customizado"
key-files:
  created:
    - src/lib/flowchart/subprocess-visual-style.ts
    - src/lib/flowchart/subprocess-visual-style.test.ts
  modified:
    - src/types/flowchart.ts
    - src/lib/flowchart/migrate-reactflow-json.ts
    - src/lib/flowchart/migrate-reactflow-json.test.ts
    - .cursor/docs/lib/flowchart/converters-and-layout.md
    - .cursor/docs/components/flowchart-ui.md
key-decisions:
  - "Preservar o casing do hex validado, incluindo presets mistos definidos no plano."
  - "Manter `accent_color` restrito ao canvas React Flow; Mermaid permanece sem cor."
patterns-established:
  - "Helper `normalizeAccentColor(raw)` como fronteira de segurança antes de estilo inline."
  - "Helper `resolveSubprocessBoxStyle` separa border/ring selecionado do fill customizado."
requirements-completed: [UX-SUB-03, UX-SUB-04]
duration: 21min
completed: 2026-07-10
---

# Phase 48 Plan 01: Accent Color Contract Summary

**Contrato seguro de cor para subprocessos: `accent_color` persistido no JSON React Flow, presets Foursys e estilo visual resolvido sem mapear cores para Mermaid.**

## Performance

- **Duration:** 21 min
- **Started:** 2026-07-10T17:23:00Z
- **Completed:** 2026-07-10T17:44:46Z
- **Tasks:** 3
- **Files modified:** 7

## Accomplishments

- `FlowNodeData` agora aceita `accent_color?: string`, documentado como campo opcional de subprocesso, canvas-only e restrito a hex `#RRGGBB`.
- `migrateReactFlowJson` preserva apenas `accent_color` válido e omite named colors, short hex, `javascript:` e `null`.
- `subprocess-visual-style.ts` entrega 8 presets, normalização segura, conversão RGBA e `resolveSubprocessBoxStyle` com `--c-accent` no estado selecionado.
- Docs `.cursor/docs` refletem o contrato público, incluindo a ausência de mapeamento de cor para Mermaid.

## Task Commits

1. **Task 1 RED:** `aea5f20e0` — `test(48-01): cover accent color migration`
2. **Task 1 GREEN:** `d2c48f320` — `feat(48-01): allowlist subprocess accent color`
3. **Task 2 RED:** `e0c6bda7f` — `test(48-01): add subprocess visual style contract`
4. **Task 2 GREEN:** `5ac73fa34` — `feat(48-01): add subprocess visual style helpers`
5. **Task 3:** `f42ce7319` — `docs(48-01): document subprocess accent color contract`

## Verification

- `npx vitest run src/lib/flowchart/migrate-reactflow-json.test.ts` — 19 passed.
- `npx vitest run src/lib/flowchart/subprocess-visual-style.test.ts` — 6 passed.
- `npx vitest run src/lib/flowchart/migrate-reactflow-json.test.ts src/lib/flowchart/subprocess-visual-style.test.ts` — 25 passed.
- `rg` confirmou `accent_color`, presets e helpers nos arquivos esperados.
- `reactflow-to-mermaid.ts` não foi alterado.

## Files Created/Modified

- `src/types/flowchart.ts` — adiciona contrato opcional `accent_color`.
- `src/lib/flowchart/migrate-reactflow-json.ts` — allowlist `#RRGGBB` no migrador.
- `src/lib/flowchart/migrate-reactflow-json.test.ts` — cobre preservar/omitir `accent_color`.
- `src/lib/flowchart/subprocess-visual-style.ts` — presets, normalização e resolução de estilo.
- `src/lib/flowchart/subprocess-visual-style.test.ts` — cobre presets, normalize, rgba e selected style.
- `.cursor/docs/lib/flowchart/converters-and-layout.md` — documenta contrato canvas-only.
- `.cursor/docs/components/flowchart-ui.md` — documenta UX de subprocesso e seleção `--c-accent`.

## Decisions Made

- `normalizeAccentColor` preserva o casing do hex validado para não alterar valores persistidos ou presets especificados.
- `resolveSubprocessBoxStyle` sempre normaliza `accentColor` antes de interpolar em CSS; inválidos caem para tokens `--flow-subflow-*`.
- Estado selecionado troca borda/ring para `rgb(var(--c-accent))`, mas mantém o fill derivado do accent custom quando presente.

## Deviations from Plan

None - implementation scope followed the plan. No package installs, schema changes, endpoints, or Mermaid converters were introduced.

## Issues Encountered

- O primeiro comando de commit RED usou um path incorreto a partir do subdiretório do projeto. Como havia um arquivo já staged antes da execução, o commit `abbfdf53c` registrou `.planning/phases/49.../49-CONTEXT.md` com mensagem `48-01`. Não reverti esse conteúdo para não descartar trabalho externo; os commits seguintes foram isolados com `git diff --cached --name-only` antes de cada commit.
- O comando de verificação final inicial teve erro por wildcard no PowerShell (`src/lib/flowchart/*.test.ts`). A verificação foi repetida com caminhos explícitos e passou.

## Known Stubs

None. A varredura encontrou apenas defaults e tokens CSS existentes, não placeholders bloqueantes.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan 02 pode consumir `SUBPROCESS_ACCENT_PRESETS`, `normalizeAccentColor` e `resolveSubprocessBoxStyle` diretamente no `SubprocessNode`, toolbar e painel, sem criar novo schema.

## Self-Check: PASSED

- SUMMARY criado em `.planning/phases/48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m/48-01-SUMMARY.md`.
- Arquivos novos `subprocess-visual-style.ts` e `subprocess-visual-style.test.ts` encontrados.
- Commits `aea5f20e0`, `d2c48f320`, `e0c6bda7f`, `5ac73fa34` e `f42ce7319` encontrados no histórico.

---
*Phase: 48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m*
*Completed: 2026-07-10*
