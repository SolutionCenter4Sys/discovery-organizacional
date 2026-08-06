---
phase: 8
slug: visual-alinhamento-profissional
status: draft
shadcn_initialized: true
preset: base-nova / neutral / lucide (components.json)
created: 2026-06-23
---

# Phase 8 — UI Design Contract

> Contrato visual e de interação para **Visual e Alinhamento Profissional**. Gerado por gsd-ui-researcher; verificação pendente em gsd-ui-checker.

**Requisitos cobertos:** INTR-01, EDGE-03, EDGE-04, EDGE-05, EDIT-01, EDIT-03, DSGN-01, DSGN-02  
**Depende de:** Phase 7 (toolbar de edge por duplo-clique — EDGE-07)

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

**Regra de escopo:** Reutilizar primitivos existentes (`Button`, `Card`, `Popover`, `Select`, `ToggleGroup`) — não introduzir biblioteca de UI paralela.

---

## Spacing Scale

Valores declarados (múltiplos de 4):

| Token | Value | Usage nesta fase |
|-------|-------|------------------|
| xs | 4px | Gap entre ícones na edge toolbar; padding interno de chip de marker |
| sm | 8px | Offset da `NodeToolbar` / edge toolbar; gap entre botões compactos |
| md | 16px | Padding do card da paleta lateral; gap do grid de tipos de nó |
| lg | 24px | Padding externo do wrapper do canvas (`Card p-3` mantido) |
| xl | 32px | — (sem uso novo nesta fase) |
| 2xl | 48px | — |
| 3xl | 64px | — |

**Exceções:**

| Elemento | Valor | Motivo |
|----------|-------|--------|
| NodeResizer handle hit area | 44×44px (invisível) | Alvo de toque acessível sem aumentar o handle visível |
| Edge toolbar botão | 24×24px (`h-6 w-6`) | Padrão já usado em `node-frame.tsx` e `editable-edge.tsx` |
| Paleta lateral largura | 176px (`w-44`) | Mantido — não alterar layout macro |

---

## Typography

| Role | Size | Weight | Line Height | Usage |
|------|------|--------|-------------|-------|
| Body | 14px (`text-sm`) | 400 | 1.5 | Labels de controles, tooltips, edge label em repouso |
| Label | 10px (`text-[10px]`) | 600 (`font-semibold`) | 1.2 | Cabeçalhos «Paleta», «Publicação»; shortLabel na paleta |
| Heading | 16px (`text-base`) | 600 | 1.2 | Títulos de seção no painel de edge (se expandido) |
| Display | — | — | — | Não aplicável nesta fase |

**Tipografia WYSIWYG do nó (EDIT-01) — valores canônicos, view ≡ edit:**

| Propriedade | Valor exato | Notas |
|-------------|-------------|-------|
| `fontSize` | `clamp(11px, calc(0.9cqi + 10px), 15px)` | Container query do `node-frame`; **mesmo valor** no `<input>` e no `<div>` de leitura |
| `fontWeight` | `500` | Herdado do frame interno |
| `lineHeight` | `1.3` | |
| `textAlign` | `center` ou `left` conforme `shapeMetaFor(shape).align` | |
| `padding` | Igual a `meta.textPadding` da forma | Ex.: rect `0.5rem 0.875rem` |
| `wordBreak` / `overflowWrap` | `break-word` / `anywhere` | |
| `color` | `rgb(var(--c-text))` | |
| `background` (modo edição) | `transparent` | **Proibido** borda, outline ou fundo extra no input |
| `border` (modo edição) | `none` | Remover o `1px solid rgba(255,255,255,0.4)` atual |
| `outline` (modo edição) | `none` | Foco via seleção do nó (anel `box-shadow` existente) |

**Edge label:** `fontSize: 11px`, `fontWeight: 500`, `lineHeight: 1.3` — inalterado; WYSIWYG da edge já segue padrão sem borda extra.

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#171B33` (`rgb(var(--c-bg))`) | Fundo do canvas blueprint, body da app |
| Secondary (30%) | `#1F2547` (`rgb(var(--c-surface))`) | Card da paleta, toolbars flutuantes (`bg-foursys-surface/95`), Controls/MiniMap |
| Accent (10%) | `#FF6A1F` (`rgb(var(--c-accent))`) | Ver lista abaixo |
| Destructive | `#F87171` (`rgb(var(--c-danger))`) | Excluir edge/nó, hover em ações destrutivas |

**Accent reservado para:**

- Anel de seleção de nó (`box-shadow` + borda quando `selected`)
- Handle de resize em hover
- Botão primário «Lançar versão» quando `isDirty`
- Indicador de snap ativo nas helper lines (ponto de interseção)
- Estado `active` em toggle do painel de edge (tipo selecionado)
- Badge de comentários (já existente — manter)

**Não usar accent em:** preenchimento de nós, fundo do canvas, markers de edge (herdam cor da stroke), helper lines em repouso.

### Tokens novos (adicionar em `globals.css`)

```css
/* Blueprint canvas */
--flow-canvas-bg: #141824;           /* fundo do viewport — mais neutro que #0d1b2a atual */
--flow-canvas-grid: rgba(255, 255, 255, 0.07);
--flow-helper-line: rgb(var(--c-info)); /* #60A5FA — alinhado ao exemplo React Flow */
--flow-helper-line-snap: rgb(var(--c-accent));
--flow-controls-bg: rgb(var(--c-surface));
--flow-controls-border: rgba(255, 255, 255, 0.1);

/* Paleta refatorada — preenchimento neutro + borda semântica (DSGN-02) */
--flow-node-start: rgba(255, 255, 255, 0.04);
--flow-node-start-border: #4ade80;
--flow-node-end: rgba(255, 255, 255, 0.04);
--flow-node-end-border: #f87171;
--flow-node-action: rgba(255, 255, 255, 0.05);
--flow-node-action-border: #7c9cf5;
--flow-node-decision: rgba(255, 255, 255, 0.05);
--flow-node-decision-border: #e8b84a;
--flow-node-subprocess: rgba(255, 255, 255, 0.05);
--flow-node-subprocess-border: #a78bfa;
--flow-node-system: rgba(255, 255, 255, 0.05);
--flow-node-system-border: #5eead4;
--flow-node-data: rgba(255, 255, 255, 0.05);
--flow-node-data-border: #fbbf24;
--flow-edge-default: #8b95a8;
--flow-edge-marker: #8b95a8;         /* herda stroke; override opcional por edge */
```

**Paleta lateral (DSGN-02):** botões draggable usam `bg-foursys-surface/80`, borda `border-white/10`, faixa superior `3px solid var(--flow-node-*-border)` — **sem** gradiente nem fill saturado no corpo do botão.

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA (fase) | **Aplicar alinhamento** — não aplicável como botão; CTA de publicação permanece **Lançar versão** |
| Empty state heading | — (canvas sempre tem fluxo carregado nesta fase) |
| Empty state body | — |
| Error state | **Não foi possível atualizar a conexão** — tente novamente ou recarregue a página. |
| Destructive confirmation | **Excluir conexão**: ação imediata via toolbar (sem modal); **Excluir seleção**: mantém comportamento atual sem confirmação |

### Microcopy — Helper lines (INTR-01)

| Contexto | Copy |
|----------|------|
| Tooltip (opcional, acessibilidade) | Alinhado com outro nó |
| Snap ativo | Sem toast — feedback puramente visual |

### Microcopy — Edge edit panel (EDGE-03/04/05)

| Controle | Label (pt-BR) | Tooltip |
|----------|---------------|---------|
| Abrir painel | — | Duplo-clique na conexão para editar |
| Tipo de traçado | Traçado | — |
| Opção bezier | Curva | Traçado Bézier |
| Opção straight | Reta | Linha reta |
| Opção step | Degrau | Traçado em degraus ortogonais |
| Opção smoothstep | Suave | Smooth step (padrão) |
| Marker fim | Seta final | Tipo da ponta que indica direção |
| ArrowClosed | Fechada | Seta preenchida |
| Arrow | Aberta | Seta em V |
| None | Nenhuma | Sem seta |
| Tamanho marker | Tamanho | Pequeno / Médio / Grande |
| Cor marker | Cor | Herda da linha (padrão) |
| Exceção | Marcar exceção | Alterna linha tracejada rosa |
| Label | Editar rótulo | Adicionar ou editar texto na conexão |
| Excluir | Excluir | Remove a conexão |

### Microcopy — Node label (EDIT-01)

| Contexto | Copy |
|----------|------|
| Placeholder implícito | Usar `palette.defaultLabel` do tipo (ex.: «Nova ação») |
| Commit vazio | Reverte para `defaultLabel` do tipo |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | `Button`, `Card`, `Popover`, `Select`, `ToggleGroup`, `Separator` (se necessário) | not required |
| Third-party | none | not applicable |

---

## Feature Contracts (Phase 8)

### 1. Helper Lines (INTR-01)

**Componente:** `src/components/processes/flowchart/editor/helper-lines.tsx` (novo overlay SVG dentro de `<ReactFlow>`).

| Propriedade | Especificação |
|-------------|---------------|
| **Quando visível** | Somente entre `onNodeDragStart` e `onNodeDragStop` do nó em arrasto; ocultar em `onPaneClick`, fim do drag e quando não há alinhamento |
| **Linhas renderizadas** | Horizontal e/ou vertical atravessando o viewport (coordenadas flow → screen via `useReactFlow().flowToScreenPosition`) |
| **Alinhamentos detectados** | Centro H, centro V, borda esquerda, borda direita, borda superior, borda inferior — contra **todos** os outros nós visíveis (exceto lanes e o próprio nó) |
| **Cor** | `var(--flow-helper-line)` — `#60A5FA` |
| **Opacidade** | `0.85` na linha; `1.0` no cruzamento quando snap ativo |
| **Espessura** | `1px` |
| **Estilo** | `stroke-dasharray: 4 4` |
| **Snap threshold** | **±4px** (flow coordinates) — padrão OSS React Flow |
| **Comportamento snap** | Ao soltar (`onNodeDragStop`), se dentro do threshold, ajustar posição do nó para o valor alinhado |
| **Shift** | Manter posição livre (snap desligado) enquanto Shift pressionado — opcional, recomendado |
| **z-index** | Acima do `Background`, abaixo dos nós (`z-index: 2` no overlay) |
| **Reduced motion** | Sem animação de entrada; linhas aparecem/desaparecem instantaneamente |

**Referência visual:** [React Flow Helper Lines example](https://reactflow.dev/examples/interaction/helper-lines) adaptado ao tema escuro Orchestra.

---

### 2. Edge Marker Picker (EDGE-03, EDGE-05)

**Estende** a toolbar de `editable-edge.tsx` entregue na Phase 7.

| Propriedade | Especificação |
|-------------|---------------|
| **Gatilho de abertura** | **Duplo-clique** na edge ou no label (`EDGE-07`) — **remover** abertura por `hovered \|\| selected` |
| **Posicionamento** | Ancorado ao ponto médio do path (`labelX`, `labelY`), `translate(-50%, -50%)`, offset vertical `+8px` abaixo do label |
| **Container** | Mesmo padrão visual da node toolbar: `rounded-md border border-white/10 bg-foursys-surface/95 px-1 py-0.5 shadow-md` |
| **markerEnd padrão global** | `MarkerType.ArrowClosed`, `width: 16`, `height: 16`, `color: var(--flow-edge-marker)` em **todas** as edges novas |
| **Tipos expostos** | `ArrowClosed` (label «Fechada»), `Arrow` (label «Aberta»), `None` (label «Nenhuma») |
| **UI do picker** | `ToggleGroup` tipo single ou 3 botões ícone (`ArrowBigRight`, `MoveRight`, `Minus`) com `title` em pt-BR |
| **Tamanhos** | Pequeno `12×12`, Médio `16×16` (default), Grande `20×20` — `Select` compacto `h-6 text-xs` |
| **Cor** | Default: herda `stroke` da edge; override opcional via color input ou preset neutro `#8b95a8` |
| **Persistência** | `markerEnd` / `markerStart` no schema v2 (`ReactFlowEdge`) |
| **markerStart** | Fora de escopo desta fase — não exibir controle (apenas fim) |

---

### 3. Edge Type Selector (EDGE-04)

| Propriedade | Especificação |
|-------------|---------------|
| **Substituir** | Botão «Mudar curva» que faz cycle (`cycleCurve`) |
| **UI** | `ToggleGroup` 4 opções ou `Select` com ícones `Spline`, `Minus`, `CornerDownRight`, `Activity` |
| **Valores** | `bezier`, `straight`, `step`, `smoothstep` |
| **Default** | `smoothstep` (edges criadas em `onConnect`) |
| **Labels pt-BR** | Curva, Reta, Degrau, Suave |
| **Estado ativo** | `text-foursys-accent` + `bg-white/5` |
| **Implementação path** | `getBezierPath`, `getStraightPath`, `getSmoothStepPath`; `step` via `getSmoothStepPath` com `borderRadius: 0` ou helper dedicado |
| **Tipo TS** | Estender `ReactFlowEdgeType` com `"step"` no schema v2 |

**Layout da toolbar de edge (ordem esquerda → direita):**

1. Editar label (`TypeIcon`)
2. Separador
3. Traçado (toggle group 4)
4. Separador
5. Marker fim (toggle 3)
6. Tamanho marker (select)
7. Exceção (`AlertTriangle`)
8. Marcar revisado (se `ai-generated`)
9. Separador
10. Excluir (`Trash2`, destructive)

---

### 4. WYSIWYG Node Label (EDIT-01)

| Propriedade | Especificação |
|-------------|---------------|
| **Gatilho** | Duplo-clique no corpo do nó ou botão lápis na `NodeToolbar` (Phase 7 / EDIT-02) |
| **Elemento** | Manter `<input>` single-line (labels BPM são curtos); alternativa `contenteditable` só se quebra de linha for necessária — **não** nesta fase |
| **Paridade visual** | Input ocupa 100% da área `textBlockStyle`; zero delta de padding, fonte ou alinhamento |
| **Sem chrome** | Sem `border`, `borderRadius`, `padding` extra no input |
| **Seleção do nó** | Anel de seleção existente (`box-shadow` accent) permanece — único indicador de modo edição |
| **Commit** | `Enter` ou `blur`; `Escape` descarta |
| **Multi-select** | Não abrir edição (EDIT-02 — Phase 7) |

---

### 5. NodeResizer — Handles Elegantes (EDIT-03)

| Propriedade | Atual | Novo (contrato) |
|-------------|-------|-----------------|
| Handle visível | 8×8px quadrado | **6×6px** quadrado com `border-radius: 2px` |
| Handle cor repouso | `rgb(var(--c-accent))` | `rgba(255, 255, 255, 0.45)` |
| Handle cor hover | — | `rgb(var(--c-accent))` |
| Handle borda | `1px solid rgb(var(--c-bg))` | `1px solid rgba(0, 0, 0, 0.4)` |
| Linha de resize | `borderColor: accent`, `borderWidth: 1` sólida | `borderColor: rgba(255,255,255,0.2)`, `borderWidth: 1`, estilo tracejado se API permitir |
| Visibilidade | `isVisible={selected}` | Mantido — só quando nó único selecionado |
| Hit area | padrão RF | Expandir área clicável invisível para **44×44px** centrada no handle (CSS `::after` ou wrapper) |

**Proibido:** handles ≥10px, cores saturadas em repouso, bordas grossas no frame durante resize.

---

### 6. Blueprint Canvas Aesthetic (DSGN-01)

Referência: [reactflow.dev](https://reactflow.dev) blueprint limpo; tema escuro Orchestra.

#### Viewport / wrapper (`canvas.tsx`)

| Propriedade | Atual | Novo |
|-------------|-------|------|
| `backgroundColor` inline | `#0d1b2a` + radial gradient azul | **`var(--flow-canvas-bg)`** (`#141824`) — **remover** `backgroundImage` radial |
| Borda wrapper | `border-white/10` | `border-white/8` |
| Cursor | `cursor-grab` | Manter; `grabbing` durante pan RMB/middle (Phase 7) |

#### Background (`<Background>`)

| Propriedade | Valor |
|-------------|-------|
| `variant` | `BackgroundVariant.Dots` |
| `gap` | `20` |
| `size` | `1` |
| `color` | `var(--flow-canvas-grid)` — `rgba(255,255,255,0.07)` |

#### Controls (`<Controls>`)

| Propriedade | Valor |
|-------------|-------|
| Posição | bottom-left (default RF) |
| Estilo | Override CSS `.react-flow__controls-button`: `background: var(--flow-controls-bg)`, `border: 1px solid var(--flow-controls-border)`, `fill: rgb(var(--c-text-muted))`, `width/height: 28px` |
| Hover | `background: rgb(var(--c-surface-2))`, `fill: rgb(var(--c-text))` |
| Separador entre botões | `border-color: var(--flow-controls-border)` |

#### MiniMap

| Propriedade | Valor |
|-------------|-------|
| `maskColor` | `rgba(0, 0, 0, 0.55)` |
| `nodeColor` | `palette.borderVar` com opacidade reduzida — função existente, cores atualizadas pós-refactor |
| Tamanho | ~180×120px (default RF) |
| Borda | `1px solid var(--flow-controls-border)`, `border-radius: 8px` |

#### Paleta lateral (`toolbar.tsx`)

| Propriedade | Valor |
|-------------|-------|
| Card | `bg-foursys-surface`, sem gradiente |
| Grid | `grid-cols-2 gap-1.5` mantido |
| Ícones | `h-4 w-4`, cor `text-foursys-text-muted`; hover `text-foursys-text` |
| Faixa tipo | `border-top: 3px solid var(--flow-node-*-border)` — único indicador cromático forte |

---

### 7. Paleta de Nós Refatorada (DSGN-02)

**Princípio:** ferramenta de diagramação neutra — fill quase transparente, identidade por **borda** e ícone, não por blocos saturados estilo «cartão IA».

| Tipo | Fill (`colorVar`) | Border (`borderVar`) | Ícone |
|------|-------------------|----------------------|-------|
| start | `rgba(255,255,255,0.04)` | `#4ade80` | `Circle` |
| end | `rgba(255,255,255,0.04)` | `#f87171` | `CircleDot` |
| action | `rgba(255,255,255,0.05)` | `#7c9cf5` | `Square` |
| decision | `rgba(255,255,255,0.05)` | `#e8b84a` | `Diamond` |
| subprocess | `rgba(255,255,255,0.05)` | `#a78bfa` | `Layers` |
| system | `rgba(255,255,255,0.05)` | `#5eead4` | `Database` |
| data | `rgba(255,255,255,0.05)` | `#fbbf24` | `FileText` |

**No canvas:** `innerStyle.background = palette.colorVar`; `border: 2px solid palette.borderVar` (inalterado estruturalmente).

**Overlay IA:** manter `--flow-ai-overlay` roxo suave — não confundir com cor de tipo.

**MiniMap / diff:** atualizar consumidores de `NODE_PALETTE[*].borderVar` automaticamente ao trocar tokens CSS.

---

## Interaction Matrix

| Ação | Gatilho | Feedback visual |
|------|---------|-----------------|
| Arrastar nó | Drag | Helper lines + snap ±4px |
| Editar label nó | Duplo-clique / lápis | Texto idêntico, sem borda fantasma |
| Redimensionar nó | Handles canto/lado | Handles 6px discretos |
| Editar edge | **Duplo-clique** na edge | Toolbar com traçado + markers |
| Mudar traçado | Toggle na toolbar | Path atualiza em tempo real |
| Mudar marker | Toggle na toolbar | Seta atualiza no `markerEnd` |
| Pan canvas | RMB / middle | Cursor grab/grabbing (Phase 7) |

---

## Arquivos impactados (referência executor)

| Arquivo | Mudança |
|---------|---------|
| `editor/helper-lines.tsx` | Novo |
| `editor/canvas.tsx` | Integrar helper lines; tokens blueprint; default `markerEnd` |
| `editor/edge-types/editable-edge.tsx` | Toolbar duplo-clique; marker + type picker |
| `editor/node-types/node-frame.tsx` | WYSIWYG input; NodeResizer styles |
| `editor/toolbar.tsx` | Estilo paleta neutra |
| `lib/flowchart/node-palette.ts` | Apontar para novos tokens (se vars mudarem de nome) |
| `app/globals.css` | Tokens `--flow-canvas-*`, `--flow-helper-line*`, paleta refactor |
| `types/flowchart.ts` | `step` em `ReactFlowEdgeType`; campos marker |

---

## Checker Sign-Off (6 pilares)

### Dimensão 1 — Copywriting
- [ ] Todos os controles da edge toolbar têm label/tooltip pt-BR
- [ ] Sem strings em inglês expostas ao analista (exceto nomes técnicos em `title` opcional)
- [ ] Mensagens de erro com caminho de ação

### Dimensão 2 — Visuals
- [ ] Helper lines: cor, dash, opacidade e threshold conforme spec
- [ ] Blueprint sem gradiente radial azul legado
- [ ] NodeResizer 6px repouso / accent hover
- [ ] Paleta lateral e nós com fill neutro

### Dimensão 3 — Color
- [ ] Proporção 60/30/10 respeitada no canvas
- [ ] Accent só nos elementos da lista «Accent reservado»
- [ ] Markers herdam stroke salvo override explícito

### Dimensão 4 — Typography
- [ ] WYSIWYG: `clamp(11px, calc(0.9cqi + 10px), 15px)` idêntico view/edit
- [ ] 4 tamanhos declarados (body/label/heading + WYSIWYG clamp)
- [ ] 2 pesos (400 body, 600 labels)

### Dimensão 5 — Spacing
- [ ] Escala 4–64px; exceções documentadas (handles, toolbar)
- [ ] Snap threshold 4px declarado e testável

### Dimensão 6 — Registry Safety
- [ ] Apenas shadcn official; sem registries terceiros

**Approval:** pending

---

*Fontes pré-populadas: ROADMAP.md (Phase 8), REQUIREMENTS.md (INTR-01, EDGE-03–05, EDIT-01/03, DSGN-01/02), PROJECT.md, research/STACK.md (±4px), components.json, canvas.tsx, toolbar.tsx, node-frame.tsx, editable-edge.tsx, node-palette.ts, globals.css*
