---
phase: 48-ux-subprocesso-agrupamento-espacial-por-conten-o-e-toolbar-m
reviewed: 2026-07-10T18:05:00Z
depth: standard
files_reviewed: 8
files_reviewed_list:
  - src/types/flowchart.ts
  - src/lib/flowchart/migrate-reactflow-json.ts
  - src/lib/flowchart/subprocess-visual-style.ts
  - src/lib/flowchart/subprocess-visual-style.test.ts
  - src/lib/flowchart/migrate-reactflow-json.test.ts
  - src/components/processes/flowchart/editor/node-types/subprocess-node.tsx
  - src/components/processes/flowchart/editor/subprocess-property-panel.tsx
  - src/components/processes/flowchart/editor/canvas.tsx
findings:
  critical: 0
  warning: 2
  info: 3
  total: 5
status: findings
---

# Phase 48: Code Review Report

**Reviewed:** 2026-07-10T18:05:00Z
**Depth:** standard
**Files Reviewed:** 8
**Status:** findings

## Summary

Revisão adversarial do contrato `accent_color`, helpers de estilo, migrador, chrome do `SubprocessNode`, painel e wiring no `canvas.tsx`. Segurança de CSS (allowlist `#RRGGBB` + presets) está sólida; Mermaid permanece sem mapeamento de cor. Há **0 critical**, mas **2 warnings** acionáveis: hint vazio pode ficar stale por `memo`+`getNodes()` sem subscription, e o write path da toolbar não aplica a mesma allowlist de presets que o canvas.

Escopo revisado = planos 48-01/48-02 (accent + chrome). Contenção espacial (`syncSubflowMembership`) já existe em `subflow-utils.ts` e não estava na lista de arquivos desta review.

## Warnings

### WR-01: Hint vazio stale — `getNodes()` sem subscription sob `memo`

**File:** `src/components/processes/flowchart/editor/node-types/subprocess-node.tsx:27-56`
**Issue:** `SubprocessNode` é `memo` e calcula `childCount` com `getNodes()` durante o render, sem `useStore`. Quando só o `parentId` de um filho muda, as props do subprocesso podem permanecer iguais → `memo` bloqueia re-render → o hint “Mova o grupo sobre os cards…” pode continuar visível com filhos já parentados (ou ausente após unparent), até outra mudança no próprio nó (seleção, resize, label).
**Fix:**
```tsx
const childCount = useStore(
  (s) => s.nodes.filter((n) => n.parentId === id).length
);
```

### WR-02: Toolbar grava `accent_color` sem allowlist de presets

**File:** `src/components/processes/flowchart/editor/node-types/subprocess-node.tsx:102-128`
**Issue:** `setAccentColor` no nó aceita qualquer string e persiste via `setNodes`. O canvas (`setSubprocessAccentColor`, L1452–1457) rejeita valores fora de `SUBPROCESS_ACCENT_PRESETS`. Hoje a toolbar só passa `preset.hex`, então o caminho feliz é seguro; a assimetria deixa um write path mais permissivo que o do painel e diverge do must-have “Only write preset hex or undefined”.
**Fix:** Reutilizar a mesma guarda do canvas (ou helper compartilhado):
```tsx
const isAllowed =
  accentColor === undefined ||
  SUBPROCESS_ACCENT_PRESETS.some((p) => p.hex === accentColor);
if (!isAllowed) return;
```

## Info

### IN-01: Comparação de swatch case-sensitive

**File:** `src/components/processes/flowchart/editor/node-types/subprocess-node.tsx:197` · `subprocess-property-panel.tsx:168`
**Issue:** `activeAccent === preset.hex` falha se o JSON tiver `#A78BFA` e o preset for `#a78bfa` (migrador preserva casing). Cor ainda renderiza; só o anel de “selecionado” some.
**Fix:** Comparar com `toLowerCase()` nos dois lados, ou normalizar casing em `normalizeAccentColor`.

### IN-02: Propriedades de borda redundantes no style object

**File:** `src/lib/flowchart/subprocess-visual-style.ts:66-71`
**Issue:** `borderWidth` / `borderStyle` / `borderColor` coexistem com o shorthand `border`. Funciona, mas é ruído e pode confundir overrides futuros.
**Fix:** Manter só `border` + `borderRadius` + `background` (e `boxShadow` quando selected).

### IN-03: Migrador não restringe `accent_color` a `type === "subprocess"`

**File:** `src/lib/flowchart/migrate-reactflow-json.ts:139-144`
**Issue:** Qualquer nó com hex válido preserva `accent_color`, embora o contrato documente o campo como de subprocesso. UI só escreve em subprocess; impacto prático baixo.
**Fix (opcional):** Em `migrateNode`, só copiar `accent_color` quando `type === "subprocess"`.

## Critical Issues

Nenhum.

---

_Reviewed: 2026-07-10T18:05:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
