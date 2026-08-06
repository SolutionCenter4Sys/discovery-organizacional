# Phase 8 — UI Review

**Audited:** 2026-06-23  
**Baseline:** `.planning/phases/08-visual-alinhamento-profissional/08-UI-SPEC.md`  
**Screenshots:** not captured (no dev server at localhost:3000)

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 2/4 | Contrato de erro de edge ausente; tooltips com inglês («Smooth step») |
| 2. Visuals | 3/4 | Blueprint/helper lines corretos; toolbar de edge densa e ícones de marker divergentes |
| 3. Color | 3/4 | Tokens Phase 8 presentes; accent em handles source fora da lista reservada |
| 4. Typography | 2/4 | `text-[9px]` fora da escala; WYSIWYG com padding duplicado no `<input>` |
| 5. Spacing | 3/4 | Escala 4px respeitada no grosso; offset toolbar edge `mt-1` (4px) vs 8px do spec |
| 6. Experience Design | 3/4 | Snap ±4px e duplo-clique ok; estado ativo incompleto e sem feedback de erro de edge |

**Overall: 16/24**

**FAIL pillars (score ≤ 2):** Copywriting (2/4), Typography (2/4)

---

## Top 3 Priority Fixes

1. **WYSIWYG — padding duplicado no label do nó** — Em modo edição o texto desloca em relação à leitura porque o `<input>` herda `textBlockStyle` (incl. `padding`) dentro de um `<div>` que já aplica o mesmo padding — quebra paridade EDIT-01 — Remover `padding` (e `width` redundante) do spread no input; manter tipografia via herança do container pai.

2. **Mensagem de erro de conexão não implementada** — Falhas ao atualizar edge (reconnect/persist) não exibem o copy contratado — analista fica sem caminho de ação — Adicionar `toast.error("Não foi possível atualizar a conexão — tente novamente ou recarregue a página.")` no handler de reconnect/edge change com `catch`.

3. **Toolbar de edge — estado ativo e tipografia** — Toggles ativos só mudam cor do texto, sem `bg-white/5`; labels em `text-[9px]` abaixo do mínimo declarado (`10px`) — hierarquia visual fraca e contrato EDGE-04 parcial — Em `ToolbarButton`, quando `active`, aplicar `bg-white/5`; substituir `text-[9px]` por `text-[10px]` nos controles de traçado/marker.

---

## Detailed Findings

### Pillar 1: Copywriting (2/4)

| Class | Finding |
|-------|---------|
| **BLOCKER** | UI-SPEC exige erro **«Não foi possível atualizar a conexão — tente novamente ou recarregue a página.»** — não há ocorrência em `editable-edge.tsx`, `canvas.tsx` nem rotas de edge. `onReconnect` em `canvas.tsx:552-559` não trata falha nem toast. |
| **WARNING** | Tooltip de traçado suave em inglês: `title: "Smooth step (padrão)"` em `editable-edge.tsx:40` — spec pede apenas pt-BR nos tooltips expostos. |
| **WARNING** | Labels de marker divergem do contrato: spec «Fechada / Aberta / Nenhuma»; implementação usa `title="Seta preenchida"`, `"Seta em V"`, `"Sem seta"` (`editable-edge.tsx:248-263`). |
| **WARNING** | «Auto-layout» permanece em inglês em `toolbar.tsx:128` e `node-context-menu.tsx:257` — fora do escopo estrito da fase mas visível no editor. |
| OK | CTAs de publicação em pt-BR («Lançar versão», «Salvar rascunho»); labels de traçado «Curva / Reta / Degrau / Suave»; `defaultLabel` da paleta via `node-palette.ts`. |

### Pillar 2: Visuals (3/4)

| Class | Finding |
|-------|---------|
| OK | `helper-lines.tsx`: cor `var(--flow-helper-line)`, dash `4 4`, opacidade `0.85`, cruzamento accent `r=4`, `zIndex: 2`. |
| OK | `canvas.tsx:1098-1100`: `backgroundColor: var(--flow-canvas-bg)` sem radial legado; `border-white/8`; `Background` gap 20, `var(--flow-canvas-grid)`. |
| OK | `node-frame.tsx:317-323`: NodeResizer 6×6px, `borderRadius: 2`, repouso `rgba(255,255,255,0.45)`; hover accent via `.flow-node-resizer-handle:hover` em `globals.css:411-413`. |
| OK | `toolbar.tsx:68-90`: paleta neutra `bg-foursys-surface/80`, faixa `borderTop 3px solid`, sem gradiente no corpo. |
| **WARNING** | Marker picker usa `ArrowRight` + `Minus rotate-45` em vez dos ícones especificados (`ArrowBigRight`, `MoveRight`, `Minus`) — affordance visual diferente do contrato EDGE-03. |
| **WARNING** | `ToolbarButton` ativo não aplica `bg-white/5` — apenas `text-foursys-accent` (`editable-edge.tsx:370-372`); spec EDGE-04 exige ambos. |
| **WARNING** | Helper lines com `aria-hidden` no SVG (`helper-lines.tsx:41`) sem tooltip opcional «Alinhado com outro nó» para acessibilidade (INTR-01 microcopy). |
| **WARNING** | Linha de resize permanece sólida (`node-frame.tsx:313-316`); spec sugere tracejado se API permitir — menor prioridade. |

### Pillar 3: Color (3/4)

| Class | Finding |
|-------|---------|
| OK | Tokens Phase 8 em `globals.css:56-83`: `--flow-canvas-bg`, `--flow-helper-line`, `--flow-helper-line-snap`, paleta neutra por tipo. |
| OK | Accent reservado: anel de seleção (`node-frame.tsx:270-277`), snap dot, badge comentários (`541`), botão «Lançar versão» dirty (`toolbar.tsx:186`). |
| OK | Helper lines em repouso usam `--c-info` (não accent); markers default `var(--flow-edge-marker)`. |
| **WARNING** | Handles **source** usam `rgb(var(--c-accent))` em todos os lados (`node-frame.tsx:570-606`) — accent não está na lista «reservado» do UI-SPEC; preenche nós/handles com laranja em escala grande no canvas. |
| **WARNING** | Hardcoded `#8b95a8` em `canvas.tsx:741`, `editable-edge.tsx:143,291` e fallback MiniMap — aceitável como preset neutro mas duplica token `--flow-edge-marker`. |

### Pillar 4: Typography (2/4)

| Class | Finding |
|-------|---------|
| OK | WYSIWYG canônico declarado: `clamp(11px, calc(0.9cqi + 10px), 15px)`, `fontWeight: 500`, `lineHeight: 1.3` em `node-frame.tsx:296-297`. |
| OK | Edge label: `fontSize: 11`, `fontWeight: 500` (`editable-edge.tsx:179-180`). |
| OK | Paleta/toolbar: `text-[10px] font-semibold` para cabeçalhos (`toolbar.tsx:70,157`). |
| **BLOCKER** | Paridade view/edit quebrada: `node-frame.tsx:467-486` — `<input style={{ ...textBlockStyle, ... }}>` dentro de `<div style={textBlockStyle}>` aplica **padding duplo** em edição; modo leitura usa `<div>` sem padding próprio. Viola EDIT-01 «zero delta de padding». |
| **WARNING** | Edge toolbar usa `text-[9px]` em 6+ lugares (`editable-edge.tsx:230-282`) — abaixo do mínimo `10px` (Label) do UI-SPEC. |
| **WARNING** | `text-[11px]` em submenu «Converter em» (`node-frame.tsx:407`) — tamanho não declarado na escala da fase. |

### Pillar 5: Spacing (3/4)

| Class | Finding |
|-------|---------|
| OK | `SNAP_DISTANCE = 4` em `helper-lines.ts:5` — threshold ±4px conforme spec. |
| OK | NodeResizer hit area 44×44 via `::after { inset: -19px }` em `globals.css:405-409` (6px + 38px = 44px). |
| OK | Paleta `w-44`, grid `gap-1.5`, card `p-3`, node toolbar `offset={8}`, botões `h-6 w-6`. |
| **WARNING** | Toolbar de edge posicionada com `mt-1` (4px) abaixo do label (`editable-edge.tsx:218`); spec pede offset vertical **+8px** abaixo do label. |
| **WARNING** | Padding duplicado no input (ver Typography) também distorce spacing percebido entre modos. |

### Pillar 6: Experience Design (3/4)

| Class | Finding |
|-------|---------|
| OK | Helper lines só durante drag; limpas em `onPaneClick`, drag stop, Shift (`canvas.tsx:902-926`). |
| OK | Snap aplicado em `onNodeDrag` e `onNodeDragStop`; Shift desliga snap. |
| OK | Edge toolbar só via duplo-clique (`onEdgeDoubleClick` + `__toolbarOpen`); hover não abre — EDGE-07 respeitado. |
| OK | Estados de loading publicação/rascunho com `Loader2` + `aria-live` (`toolbar.tsx:207-235`). |
| OK | `defaultMarkerEnd()` e `smoothstep` em novas edges (`canvas.tsx:533-536, 1133-1137`). |
| **WARNING** | Sem feedback de erro ao falhar atualização de conexão (ver Copywriting BLOCKER). |
| **WARNING** | Estado `active` dos toggles de traçado/marker sem fundo — usuário pode não perceber seleção atual em toolbar densa. |
| **WARNING** | Helper lines sem canal acessível (somente visual). |

**Registry audit:** shadcn official only per UI-SPEC; 0 third-party blocks checked, no flags.

---

## Files Audited

- `.planning/phases/08-visual-alinhamento-profissional/08-UI-SPEC.md`
- `src/components/processes/flowchart/editor/canvas.tsx`
- `src/components/processes/flowchart/editor/helper-lines.tsx`
- `src/components/processes/flowchart/editor/toolbar.tsx`
- `src/components/processes/flowchart/editor/node-types/node-frame.tsx`
- `src/components/processes/flowchart/editor/edge-types/editable-edge.tsx`
- `src/app/globals.css`
- `src/lib/flowchart/helper-lines.ts`
- `src/lib/flowchart/node-palette.ts`
- `src/lib/flowchart/marker-utils.ts`
