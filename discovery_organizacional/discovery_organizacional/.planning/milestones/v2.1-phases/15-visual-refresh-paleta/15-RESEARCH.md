# Phase 15: Visual Refresh + Paleta — Research

**Researched:** 2026-06-24
**Phase:** 15-visual-refresh-paleta
**Requirements:** DSGN-03, DSGN-04, UI-03
**Mode:** Level 0 (brownfield — padrões Phase 8 revertidos parcialmente)

---

## Executive Summary

UAT v2.0 (itens 3, 8, 9) reportou cards cinza sem personalidade, selo IA inconsistente e paleta lateral cortando ações de publicação. Phase 8 intencionalmente **muted** os tokens `--flow-node-*` para blueprint neutro; Phase 15 **re-satura fills** mantendo arquitetura NODE_PALETTE + CSS vars. O selo Bot já existe em `node-frame.tsx` (L496–529) condicionado a `source !== "human"`; `graphToReactFlow` já emite `source: "ai-generated"`. O gap provável é visual (fills apagados fazem human e AI parecerem iguais) + accent bar da paleta ocupando espaço vertical. Nenhuma dependência npm nova.

---

## Standard Stack

| Layer | Module | Role |
|-------|--------|------|
| Tokens | `src/app/globals.css` | `--flow-node-*`, `--flow-diff-*`, `--flow-ai-overlay` |
| Palette registry | `src/lib/flowchart/node-palette.ts` | `NODE_PALETTE` → CSS vars |
| Node chrome | `src/components/processes/flowchart/editor/node-types/node-frame.tsx` | fill/border/shadow + Bot badge |
| Sidebar | `src/components/processes/flowchart/editor/toolbar.tsx` | `FlowToolbar` paleta + ações |
| Import source | `src/lib/import/normalize/graph-to-reactflow.ts` | `source: "ai-generated"` em nós/edges |
| Pipeline IA | `src/lib/agents/mermaid-generator.ts` | `defaultSource: "ai-generated"` via `mermaidToReactFlow` |
| Migrate | `src/lib/flowchart/migrate-reactflow-json.ts` | default `human` se `source` ausente/inválido |

---

## Architecture Patterns

### DSGN-03 — Token refresh (reverter parcial Phase 8)

**Estado atual (Phase 8):** fills `rgba(255,255,255,0.04–0.05)` — quase idênticos entre tipos; borda semântica 2px em `node-frame` (`border: 2px solid`).

**Alvo (CONTEXT DSGN-03):**
- Fills com **tint da cor semântica** (~`rgba(hue, 0.14–0.20)`) — legíveis no dark `#141824`
- Borda **1px** cor semântica muted OU sombra `box-shadow` sutil; seleção mantém ring accent existente
- `NODE_PALETTE` permanece única fonte — só alterar valores em `globals.css` + estilo frame
- **Não alterar** `--flow-diff-*` (diff de versões EDIT-09)
- Contraste texto `rgb(var(--c-text))` sobre fill — validar ratio ≥ 4.5:1 onde possível (start/end podem usar borda como diferenciador)

**Referência pré-Phase 8** (08-RESEARCH.md): `--flow-node-action: rgba(59, 130, 246, 0.12)` — usar como baseline de saturação, ajustar demais tipos proporcionalmente.

### DSGN-04 — Selo IA + source audit

**Badge existente:** `node-frame.tsx` renderiza `<Bot>` quando `source === "ai-generated"`; `CheckCircle2` para `ai-reviewed`; overlay `--flow-ai-overlay` em AI nodes.

**Paths que DEVEM emitir `ai-generated`:**
| Path | Arquivo | Status |
|------|---------|--------|
| Import visual | `graph-to-reactflow.ts` L70 | ✅ testado |
| Import engine | `import-engine.ts` → graphToReactFlow | ✅ |
| Pipeline Mermaid | `mermaid-generator.ts` defaultSource | ✅ |
| Migrate legado | `migrate-reactflow-json.ts` | default `human` se ausente — correto para nós manuais antigos |
| Drop paleta | `canvas.tsx` onDrop L601 | `human` — correto |
| Edição label | `node-frame.tsx` commit L225 | promove ai-generated → human — intencional |

**Edge badge:** `editable-edge.tsx` L437 já checa `ai-generated` — extrair componente compartilhado para consistência visual.

**Human não "morto":** resolver primariamente via DSGN-03 (fills por tipo); badge ausente em `human` é correto — diferenciação = cor do tipo.

### UI-03 — FlowToolbar scroll

**Problema:** `Card` com `self-start` + seções empilhadas (paleta + undo + publicação + status) excedem `height` do canvas flex — publicação cortada.

**Solução:** `h-full max-h-full flex flex-col`; região scrollável `flex-1 min-h-0 overflow-y-auto` englobando paleta + ações; status fixo no rodapé. Remover `style={{ borderTop: 3px solid }}` dos botões draggable (L84–86) — substituir por swatch 8×8 ou `border-l-2` discreto com `item.borderVar`.

**Canvas wrapper:** `canvas.tsx` L1235 — flex row com `height` fixo; toolbar deve usar `h-full` (não `self-start`).

---

## Don't Hand-Roll

| Problem | Use Instead | Why |
|---------|-------------|-----|
| Cores hardcoded por node-type em TSX | `NODE_PALETTE` + CSS vars | Fonte única (D-03 CONTEXT) |
| Novo enum de cores | Atualizar `--flow-node-*` only | Diff tokens intactos |
| Scroll na página inteira | `overflow-y-auto` no Card interno | Mantém canvas height fixo |

---

## Common Pitfalls

1. **Quebrar diff visual** — não tocar `--flow-diff-added/removed/changed`
2. **Subflow tokens** — `--flow-subflow-bg` referencia subprocess; atualizar só se subprocess token mudar
3. **Borda 2px + clip-path** — diamond/parallelogram: manter borda no inner clipped; sombra no wrapper externo se necessário
4. **Testes frágeis de cor exata** — testar padrão `rgba(` com alpha > 0.10, não hex fixo

---

## Package Legitimacy Audit

Nenhum pacote novo nesta fase.

---

## Architectural Responsibility Map

| Concern | Owner file |
|---------|------------|
| Cor por tipo de nó | `globals.css` + `node-palette.ts` |
| Chrome visual do nó | `node-frame.tsx` |
| Selo IA | `node-frame.tsx` (+ extrair `ai-source-badge.tsx`) |
| Paleta lateral | `toolbar.tsx` |
| Source em import | `graph-to-reactflow.ts` |
| Source em pipeline texto | `mermaid-generator.ts` |

---

## Source Audit (planning input)

```
SOURCE    | ID       | Feature                              | Plan  | Status
--------- | -------- | ------------------------------------ | ----- | -------
GOAL      | —        | Cards com personalidade; paleta OK   | 01-03 | COVERED
REQ       | DSGN-03  | Fills vivos; borda fina/sombra       | 01    | COVERED
REQ       | DSGN-04  | Selo IA consistente; human não morto | 01,02 | COVERED
REQ       | UI-03    | Paleta scroll; sem accent bar        | 03    | COVERED
RESEARCH  | —        | Token tint ~0.12-0.20 saturação      | 01    | COVERED
RESEARCH  | —        | graphToReactFlow ai-generated        | 02    | COVERED
RESEARCH  | —        | FlowToolbar h-full + overflow        | 03    | COVERED
CONTEXT   | DSGN-03  | --flow-node-* refresh                | 01    | COVERED
CONTEXT   | DSGN-03  | node-frame borda fina/sombra         | 01    | COVERED
CONTEXT   | DSGN-03  | NODE_PALETTE fonte única             | 01    | COVERED
CONTEXT   | DSGN-03  | Não quebrar --flow-diff-*            | 01    | COVERED
CONTEXT   | DSGN-04  | Selo Bot ai-generated                | 02    | COVERED
CONTEXT   | DSGN-04  | Audit graphToReactFlow               | 02    | COVERED
CONTEXT   | DSGN-04  | Human diferenciado por tipo          | 01    | COVERED
CONTEXT   | UI-03    | Scroll interno paleta                | 03    | COVERED
CONTEXT   | UI-03    | Remover accent bar superior          | 03    | COVERED
```

---

## Recommended Plan Split

| Plan | Wave | REQ | Files |
|------|------|-----|-------|
| 15-01 | 1 | DSGN-03 | globals.css, node-frame.tsx, flow-node-tokens.test.ts |
| 15-02 | 1 | DSGN-04 | ai-source-badge.tsx, node-frame.tsx, editable-edge.tsx, source-attribution.test.ts |
| 15-03 | 2 | UI-03 | toolbar.tsx, canvas.tsx |

**Nota:** 15-01 e 15-02 ambos tocam `node-frame.tsx` — 15-02 depende de 15-01 (wave 2) OU merge badge task em 15-01. ROADMAP define wave 1 paralelo — resolver com **15-02 depend_on: []** mas **node-frame edits only in 15-02 for badge extract**; 15-01 limita-se a innerStyle border/shadow sem mover badge JSX. Sem overlap: 15-01 muda L262-286 (innerStyle); 15-02 extrai L450-529 para componente.

---

*Research complete — ready for planning*
