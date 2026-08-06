---
phase: 11
slug: subflows-e-richtext
status: approved
shadcn_initialized: true
preset: base-nova / neutral / lucide (components.json)
created: 2026-06-23
reviewed_at: 2026-06-23
---

# Phase 11 — UI Design Contract

> Contrato visual e de interação para **Subflows e Richtext**. Gerado por gsd-ui-researcher; verificação pendente em gsd-ui-checker.

**Requisitos cobertos:** SUBF-01, SUBF-02  
**Depende de:** Phase 8 (WYSIWYG label, NodeResizer elegante, tokens blueprint — EDIT-01/03, DSGN-01/02); Phase 7 (schema v2 `richtextContent`, clipboard subárvore — SCHM-01, HIST-01)

---

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn/ui v4 |
| Preset | `style: base-nova`, `baseColor: neutral`, `cssVariables: true` (`components.json`) |
| Component library | `@base-ui/react` (via shadcn base-nova) |
| Icon library | `lucide-react` |
| Font | Geist Sans (`--font-geist-sans` → `--font-sans`) |
| Styling | Tailwind v4 + tokens em `src/app/globals.css` |
| Canvas lib | `@xyflow/react` 12.x |
| Richtext lib | Tiptap v3 (`@tiptap/react`, `starter-kit`, `extension-link`) |

**Regra de escopo:** Herdar integralmente o contrato da Phase 8 para canvas, paleta e toolbars. Nesta fase, adicionar apenas tokens e componentes do **container subprocesso** e do **editor richtext inline** — não introduzir biblioteca de UI paralela além do Tiptap.

---

## Spacing Scale

Valores declarados (múltiplos de 4) — **herdados da Phase 8**; abaixo apenas uso **novo** nesta fase:

| Token | Value | Usage nesta fase |
|-------|-------|------------------|
| xs | 4px | Gap entre botões da BubbleMenu; padding interno de chip de formatação |
| sm | 8px | Padding interno do header do subflow; gap header ↔ corpo richtext; offset da NodeToolbar do subprocesso |
| md | 16px | Padding lateral do container subprocesso; margem interna da área de drop (filhos) |
| lg | 24px | — (sem uso novo) |
| xl | 32px | — |
| 2xl | 48px | — |
| 3xl | 64px | — |

**Exceções:**

| Elemento | Valor | Motivo |
|----------|-------|--------|
| Container subprocesso default | **420×300px** | Área mínima útil para título + richtext + 1–2 nós filhos (11-RESEARCH.md) |
| Container subprocesso mínimo | **280×180px** | `NodeResizer` minWidth/minHeight — cabe header (36px) + editor (80px) + respiro |
| Header subprocesso altura | **36px** | Faixa fixa para título editável + ícone `Layers` |
| Área richtext min-height | **80px** | Corpo Tiptap vazio editável |
| BubbleMenu botão | **24×24px** (`h-6 w-6`) | Alinhado à edge/node toolbar Phase 8 |
| Hit area resize handle | **44×44px** (invisível) | Herdado Phase 8 EDIT-03 |
| Drop zone visual inset | **16px** da borda interna | Filhos não colados na borda do container |

---

## Typography

| Role | Size | Weight | Line Height | Usage |
|------|------|--------|-------------|-------|
| Body | 14px (`text-sm`) | 400 | 1.5 | Corpo richtext Tiptap; tooltips BubbleMenu |
| Label | 10px (`text-[10px]`) | 600 (`font-semibold`) | 1.2 | Placeholder vazio richtext; hint «Arraste nós para cá» |
| Heading | 16px (`text-base`) | 600 | 1.2 | — (reservado; título usa WYSIWYG abaixo) |
| Display | — | — | — | Não aplicável |

**Tipografia WYSIWYG do título do subflow (SUBF-01) — reutilizar contrato EDIT-01 da Phase 8:**

| Propriedade | Valor exato | Notas |
|-------------|-------------|-------|
| `fontSize` | `14px` (`text-sm`) | Fixo no header — **não** usar clamp do node-frame (header é faixa horizontal) |
| `fontWeight` | `600` | Semibold — distingue título de corpo richtext (400) |
| `lineHeight` | `1.2` | |
| `textAlign` | `left` | Título alinhado à esquerda com ícone `Layers` |
| `padding` | `8px 12px` | Dentro do header |
| `color` | `rgb(var(--c-text))` | |
| `background` (modo edição) | `transparent` | **Proibido** borda, outline ou fundo extra no input |
| `border` / `outline` (modo edição) | `none` | Foco via seleção do nó (anel accent Phase 8) |

**Tipografia corpo richtext (SUBF-02 — Tiptap ProseMirror):**

| Propriedade | Valor |
|-------------|-------|
| `fontSize` | `14px` |
| `fontWeight` | `400` (negrito via `<strong>` → 600) |
| `lineHeight` | `1.5` |
| `color` | `rgb(var(--c-text))` |
| Links | `color: rgb(var(--c-info))`; `text-decoration: underline`; hover `rgb(var(--c-primary))` |
| Listas | `padding-left: 1.25rem`; marcadores visíveis |
| Placeholder (vazio) | `color: rgb(var(--c-text-dim))`; texto «Descreva o subprocesso…» |

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#171B33` (`rgb(var(--c-bg))`) | Canvas blueprint (Phase 8) |
| Secondary (30%) | `#1F2547` (`rgb(var(--c-surface))`) | Fundo do container subprocesso; BubbleMenu; header subprocesso |
| Accent (10%) | `#FF6A1F` (`rgb(var(--c-accent))`) | Ver lista abaixo |
| Destructive | `#F87171` (`rgb(var(--c-danger))`) | Excluir subflow; botão lixeira na toolbar |

**Accent reservado para (nesta fase + herdado Phase 8):**

- Anel de seleção do container subprocesso (`box-shadow` + borda quando `selected`)
- Handle de resize em hover (Phase 8 EDIT-03)
- Estado `active` em botão da BubbleMenu (negrito/lista ativa)
- Highlight de drop zone quando nó arrastado sobrepõe container (`border-color` accent + glow sutil)
- **Não** usar accent no preenchimento do corpo richtext nem no texto formatado

**Identidade cromática do tipo subprocesso (herdar Phase 8 DSGN-02 quando disponível):**

| Parte | Fill | Border |
|-------|------|--------|
| Container subprocesso | `rgba(255,255,255,0.05)` (`--flow-node-subprocess` pós-Phase 8) | `#a78bfa` (`--flow-node-subprocess-border`) |
| Header | `rgba(255,255,255,0.06)` — levemente mais claro que corpo | Borda inferior `1px solid rgba(255,255,255,0.1)` |
| Área richtext | `rgba(0,0,0,0.15)` — recuo visual do header | — |
| Área de drop (filhos) | Transparente — nós filhos visíveis sobre o fundo do container | Borda tracejada `1px dashed rgba(255,255,255,0.12)` **somente quando** container selecionado e **sem** filhos |

### Tokens novos (adicionar em `globals.css`)

```css
/* Subflow container (Phase 11) */
--flow-subflow-bg: rgba(255, 255, 255, 0.05);
--flow-subflow-header-bg: rgba(255, 255, 255, 0.06);
--flow-subflow-border: var(--flow-node-subprocess-border);
--flow-subflow-drop-hint: rgba(255, 255, 255, 0.12);
--flow-subflow-drop-active: rgb(var(--c-accent));
--flow-subflow-richtext-bg: rgba(0, 0, 0, 0.15);
--flow-subflow-richtext-placeholder: rgb(var(--c-text-dim));

/* Tiptap selection */
--flow-richtext-selection: rgba(var(--c-primary), 0.35);
```

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA (fase) | **Adicionar subprocesso** — ação implícita ao arrastar «Subprocesso» da paleta (sem botão dedicado) |
| Empty state heading | — (subflow recém-criado já mostra container) |
| Empty state body (richtext) | **Descreva o subprocesso…** — placeholder Tiptap quando `richtextContent` vazio |
| Empty state body (drop zone) | **Arraste nós para cá** — hint tracejado quando selecionado e sem filhos |
| Error state (autosave) | **Não foi possível salvar o fluxograma** — tente novamente ou recarregue a página. |
| Error state (link inválido) | **Use um link http, https ou mailto** — toast ou feedback inline ao colar URL inválida |
| Destructive confirmation | **Excluir subprocesso**: inclui todos os nós internos — ação imediata via toolbar/context menu (sem modal); mesmo padrão Phase 7 «Excluir seleção» |

### Microcopy — Título do subflow (SUBF-01)

| Contexto | Copy |
|----------|------|
| Placeholder implícito | `palette.defaultLabel` → **Subprocesso** |
| Commit vazio | Reverte para **Subprocesso** |
| Gatilho edição | Duplo-clique no header ou botão lápis na `NodeToolbar` |

### Microcopy — BubbleMenu richtext (SUBF-02)

| Controle | Label (pt-BR) | Tooltip / `title` |
|----------|---------------|-------------------|
| Negrito | **N** | Negrito (Ctrl+B) |
| Lista com marcadores | **•** | Lista com marcadores |
| Lista numerada | **1.** | Lista numerada |
| Link | **🔗** (ícone `Link2`) | Inserir link |
| Remover link | **✕** | Remover link (visível com seleção em link) |

**Comportamento link:** prompt nativo `window.prompt("URL do link:", "https://")` ou popover mínimo inline — **proibido modal Dialog shadcn** como fluxo principal (SUBF-02).

### Microcopy — Containment (SUBF-01)

| Contexto | Copy |
|----------|------|
| Nó solto dentro do container | Sem toast — feedback visual (borda accent no drop) |
| Arrastar filho para fora | Remove `parentId` silenciosamente — sem confirmação |
| Toolbar subprocesso | Reutilizar microcopy Phase 7/8: Editar texto, Comentários, Duplicar, Excluir |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | `Button` (BubbleMenu), `Separator` (opcional) | not required |
| Third-party | none | not applicable |

**Nota:** Tiptap (`@tiptap/*`) é dependência npm direta, não bloco shadcn — vetting via Package Legitimacy Audit em `11-RESEARCH.md`.

---

## Feature Contracts (Phase 11)

### 1. Container Subprocesso (SUBF-01)

**Componente:** `src/components/processes/flowchart/editor/node-types/subprocess-node.tsx` (refatorar — **não** usar `NodeFrame` retangular pequeno).

| Propriedade | Especificação |
|-------------|---------------|
| **Layout** | Coluna flex: header fixo (36px) + corpo flexível (richtext + overlay de filhos RF) |
| **Dimensões default** | `width: 420`, `height: 300` ao criar da paleta |
| **Dimensões mínimas** | `minWidth: 280`, `minHeight: 180` via `NodeResizer` |
| **Borda** | `2px solid var(--flow-subflow-border)`; quando `selected`: borda `rgb(var(--c-accent))` + `box-shadow: 0 0 0 3px rgba(var(--c-accent), 0.25)` |
| **Border radius** | `8px` (consistente com rect Phase 8) |
| **zIndex** | `0` (pais abaixo dos filhos; filhos herdam stacking RF) |
| **Handles** | **Ocultos** no container pai (`showHandles: false`) — conexões entram/saem dos nós filhos |
| **NodeResizer** | Visível só quando único selecionado; handles **6×6px** repouso / accent hover (Phase 8 EDIT-03) |
| **Filhos** | Renderizados pelo React Flow com `parentId` + `extent: "parent"` — **não** reimplementar posicionamento manual |
| **Modo layout** | Subflows **somente** em `layoutMode === "flow"` — guards em `canvas.tsx` para não colidir com lanes swimlane |

**Header (título editável):**

| Propriedade | Especificação |
|-------------|---------------|
| Conteúdo | `data.label` — input single-line WYSIWYG (Phase 8) |
| Ícone | `Layers` `h-4 w-4` à esquerda, cor `var(--flow-subflow-border)` |
| Gatilho | Duplo-clique no header; botão lápis na `NodeToolbar` |
| Commit | `Enter` ou `blur`; `Escape` descarta |
| Classes RF no header | `nodrag` no input durante edição; header arrastável quando não editando |

**Drop zone hint (filhos):**

| Propriedade | Especificação |
|-------------|---------------|
| **Quando visível** | Container `selected` **e** zero filhos com `parentId === id` |
| **Visual** | Retângulo tracejado `border: 1px dashed var(--flow-subflow-drop-hint)` centrado na metade inferior |
| **Copy** | «Arraste nós para cá» — `text-[10px]`, cor `--flow-subflow-richtext-placeholder` |
| **Durante drag de nó externo** | Se centro do nó ∈ bounds do container: borda container `var(--flow-subflow-drop-active)` + opacidade hint `1` |

**NodeToolbar:** mesmo padrão visual Phase 8 (`rounded-md border border-white/10 bg-foursys-surface/95 px-1 py-0.5 shadow-md`); incluir botão lápis para título; **não** abrir modal de richtext.

---

### 2. Painel Richtext Inline (SUBF-02)

**Componente:** `src/components/processes/flowchart/editor/node-types/subflow-richtext-editor.tsx` (novo, recomendado) ou seção em `subprocess-node.tsx`.

| Propriedade | Especificação |
|-------------|---------------|
| **Posição** | Abaixo do header, acima da área de filhos; ocupa largura total do container menos padding `16px` horizontal, `8px` vertical |
| **Persistência** | `data.richtextContent` — string HTML Tiptap; debounce **400ms** no `onUpdate` |
| **Modo** | Sempre inline no canvas — **proibido** `Dialog`, `Sheet` ou navegação para outra rota |
| **Extensões Tiptap** | `StarterKit` (bold, bulletList, orderedList, paragraph); `Link` com `openOnClick: false`, `autolink: true`, `protocols: ["http", "https", "mailto"]`, `validate` rejeitando `javascript:` |
| **Isolamento RF** | `editorProps.attributes.class` inclui `nodrag nopan nokey` |
| **Foco** | Clique no corpo foca editor; não seleciona/dragga o container (exceto arrastar pela borda/header) |
| **Undo/redo** | Quando foco em `.ProseMirror`, `Ctrl+Z`/`Ctrl+Y` **não** disparam undo do canvas (Phase 7 guard) |
| **Scroll** | Overflow-y `auto` no corpo se conteúdo exceder altura; max-height = `containerHeight - header - padding` |
| **Read-only** | Quando nó não selecionado: conteúdo renderizado sem toolbar; links `pointer-events: none` durante pan |

**Referência visual:** sticky note / nota inline estilo n8n — header compacto + corpo editável no mesmo card, sem chrome de modal.

---

### 3. BubbleMenu — Toolbar Compacta (SUBF-02)

**Componente:** `BubbleMenu` de `@tiptap/react/menus` (fallback: toolbar fixa fina abaixo do header se BubbleMenu indisponível — registrar decisão no plano).

| Propriedade | Especificação |
|-------------|---------------|
| **Quando visível** | Seleção de texto no editor **ou** editor focado com cursor (toolbar fixa fallback) |
| **Posicionamento** | Flutuante acima da seleção; offset `8px`; classe `nodrag nopan` |
| **Container** | `flex items-center gap-1 rounded-md border border-white/10 bg-foursys-surface/95 px-1 py-0.5 shadow-md` |
| **Botões** | 4 ações: Negrito, Lista •, Lista 1., Link — ver copywriting acima |
| **Estado active** | `text-foursys-accent bg-white/5` quando mark ativo |
| **Estado default** | `text-foursys-text-muted hover:text-foursys-text hover:bg-white/5` |
| **Tamanho botão** | `h-6 w-6` com ícones `h-3 w-3` (`Bold`, `List`, `ListOrdered`, `Link2`) |
| **Atalhos** | `Ctrl+B` negrito; listas via toolbar (StarterKit shortcuts nativos permitidos) |

**Proibido:** toolbar full-width tipo Word; modal de formatação; barra com >6 controles nesta fase.

---

### 4. Containment — Arrastar Nós para Dentro (SUBF-01)

**Handlers:** `canvas.tsx` — `onNodeDragStop` + helper `findSubflowParentAt` em `subflow-utils.ts`.

| Propriedade | Especificação |
|-------------|---------------|
| **Hit test** | Centro do nó arrastado ∈ retângulo `[position, position + width/height]` do subprocesso |
| **Exclusões** | Não reparentar `type: lane`, `type: subprocess` sobre si, ou filho já filho de outro pai sem soltar fora primeiro |
| **Ao soltar dentro** | `parentId = subprocess.id`, `extent: "parent"`, `position` relativa ao canto superior-esquerdo do pai |
| **Ao soltar fora** | Limpar `parentId` e `extent`; posição absoluta no canvas |
| **Ordenação** | `sortNodesParentsFirst` após cada reparent (11-RESEARCH.md) |
| **Feedback durante drag** | Borda accent no container candidato; sem toast |
| **Aninhamento** | Subprocesso dentro de subprocesso **permitido** tecnicamente; z-index pai < filho container |

---

### 5. Excluir e Duplicar Subflow

| Ação | Comportamento visual |
|------|---------------------|
| **Excluir subprocesso** | Remove pai **e** todos descendentes (`parentId` recursivo); edges órfãs removidas |
| **Duplicar** | Phase 7 clipboard: colar subárvore com IDs novos; offset visual `+24px` |
| **Confirmação** | Nenhuma modal — padrão «Excluir» imediato da toolbar |
| **Feedback** | Nó desaparece; autosave debounced |

---

### 6. Estados Vazios e Colapsado (discrição Phase 11)

| Estado | Visual |
|--------|--------|
| Subflow novo (sem filhos, sem richtext) | Container 420×300; placeholder richtext; hint drop zone |
| Com richtext, sem filhos | Hint drop zone permanece na metade inferior |
| Com filhos, sem richtext | Placeholder richtext; hint drop zone oculto |
| Não selecionado | Sem NodeResizer; sem hint drop; richtext read-only |

**Fora de escopo v2.0:** modo colapsado para card BPM pequeno — um único visual container; validar com ORG em UAT (11-RESEARCH open question).

---

## Interaction Matrix

| Ação | Gatilho | Feedback visual |
|------|---------|-----------------|
| Criar subflow | Drag «Subprocesso» da paleta | Container 420×300 aparece no drop point |
| Editar título | Duplo-clique header / lápis | WYSIWYG sem borda fantasma |
| Editar richtext | Clique no corpo | Cursor texto; BubbleMenu na seleção |
| Formatar texto | BubbleMenu ou atalhos | Botão active accent |
| Inserir link | Botão 🔗 + prompt URL | Link sublinhado info color |
| Arrastar nó para dentro | Drag-stop sobre container | Borda accent durante hover; filho contido |
| Mover subflow | Drag header/borda | Filhos movem com pai (RF nativo) |
| Redimensionar subflow | Handles canto/lado | Handles 6px discretos (Phase 8) |
| Excluir subflow | Toolbar / Delete | Remove árvore inteira |
| Undo texto | Ctrl+Z com foco richtext | Só Tiptap — grafo intacto |
| Undo grafo | Ctrl+Z sem foco richtext | Phase 7 history |

---

## Arquivos impactados (referência executor)

| Arquivo | Mudança |
|---------|---------|
| `editor/node-types/subprocess-node.tsx` | Refatorar: container header + richtext + resizer |
| `editor/node-types/subflow-richtext-editor.tsx` | Novo: Tiptap + BubbleMenu |
| `editor/canvas.tsx` | Drop-in-container, delete cascade, mappers `extent`/`parentId` |
| `lib/flowchart/subflow-utils.ts` | Hit-test, sort, clone, descendants |
| `types/flowchart.ts` | `FlowNodeData.richtextContent?`, `ReactFlowNode.extent?` |
| `app/globals.css` | Tokens `--flow-subflow-*`, estilos `.ProseMirror` no subflow |
| `hooks/use-flow-clipboard.ts` | Paste subárvore (Phase 7 delta) |

---

## Checker Sign-Off (6 pilares)

### Dimensão 1 — Copywriting
- [ ] Placeholder richtext e hint drop zone em pt-BR
- [ ] Tooltips BubbleMenu em pt-BR
- [ ] Mensagem link inválido com caminho de ação
- [ ] Sem strings em inglês expostas ao analista (exceto «http» em prompt de URL)

### Dimensão 2 — Visuals
- [ ] Container 420×300 default; min 280×180
- [ ] Header 36px + ícone Layers + título WYSIWYG
- [ ] BubbleMenu compacta estilo toolbar Phase 8
- [ ] Drop hint tracejado quando selecionado sem filhos
- [ ] Sem modal de edição richtext

### Dimensão 3 — Color
- [ ] Borda subprocesso `#a78bfa` (ou token Phase 8)
- [ ] Accent só em seleção, drop active, botão active BubbleMenu
- [ ] Corpo richtext fundo neutro escuro — sem fill accent

### Dimensão 4 — Typography
- [ ] Título 14px/600; corpo 14px/400 line-height 1.5
- [ ] 3 tamanhos efetivos (10px hint, 14px body/título, WYSIWYG título fixo)
- [ ] 2 pesos (400 corpo, 600 título/strong)

### Dimensão 5 — Spacing
- [ ] Padding container 16px; header 8×12px
- [ ] Gap header-corpo 8px
- [ ] BubbleMenu botões 24×24px

### Dimensão 6 — Registry Safety
- [ ] Apenas shadcn official para primitivos UI
- [ ] Tiptap npm — audit documentado em RESEARCH

**Approval:** approved 2026-06-23

---

*Fontes pré-populadas: ROADMAP.md (Phase 11), REQUIREMENTS.md (SUBF-01/02), 11-RESEARCH.md, 08-UI-SPEC.md (design system herdado), components.json, subprocess-node.tsx, node-frame.tsx, node-palette.ts, globals.css, ui-brand.md (defaults Foursys)*
