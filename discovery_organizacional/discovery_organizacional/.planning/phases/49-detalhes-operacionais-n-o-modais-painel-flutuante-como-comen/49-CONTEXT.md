# Phase 49: Detalhes operacionais não-modais — painel flutuante como comentários - Context

**Gathered:** 2026-07-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Substituir o `Sheet` modal de “Detalhes da etapa” (`ActionPropertyPanel`) por um painel flutuante não-modal no mesmo padrão de `NodeCommentPopover`, para o analista pan/zoom/selecionar no canvas enquanto consulta ou edita tempo, responsável e sistemas. Fora de escopo: converter `SubprocessPropertyPanel` (permanece Sheet); mudanças de campos do formulário; Phase 48 (UX subprocesso).

</domain>

<decisions>
## Implementation Decisions

### Modelo de interação
- Popover não-modal como comentários (sem backdrop)
- Clique fora não fecha — permite navegar no canvas
- Esc e botão X fecham
- Um por vez: abrir detalhes fecha comentários e vice-versa (evita sobreposição)

### Posição e layout
- Ancora perto do nó (coords viewport), como comentários
- Drag pelo header habilitado (Feature H dos comentários)
- Largura ~360px (paridade visual com comentários)
- Scroll interno no painel para listas longas

### Escopo do painel
- Só `ActionPropertyPanel` (“Detalhes da etapa”)
- `SubprocessPropertyPanel` permanece Sheet nesta fase
- Extrair/espelhar shell flutuante compartilhado com padrão `NodeCommentPopover`
- Mesmos campos do formulário (tempo, SLA, responsável, sistemas, animações) — só muda o chrome

### Troca de nó e persistência
- Abrir detalhes de outro nó troca o conteúdo (reset form) com painel aberto
- Auto-salvar o nó anterior antes de trocar (evita perda de edits)
- Mantém botão “Salvar” explícito
- Após Salvar, painel permanece aberto no mesmo nó

### Claude's Discretion
- Detalhes de implementação do shell compartilhado vs. fork local em `action-property-panel.tsx`
- Cálculo exato de âncora a partir do nó React Flow / context menu
- Wiring no `canvas.tsx` para exclusão mútua com comentários

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `NodeCommentPopover` (`src/components/processes/flowchart/node-comment-popover.tsx`) — padrão não-modal: sem backdrop, Esc/X, drag, âncora viewport, clique fora não fecha
- `ActionPropertyPanel` (`src/components/processes/flowchart/editor/action-property-panel.tsx`) — formulário atual em Sheet
- `openNodeProperties` / `propertyPanelNodeId` em `canvas.tsx`

### Established Patterns
- Comentários: popover flutuante `fixed` com `z-index` alto; drag via header; `POPOVER_WIDTH = 360`
- Painéis de propriedade: Sheet shadcn `side="right"` com backdrop (bloqueia canvas)
- Exclusão mútua parcial já existe entre action e subprocess panels

### Integration Points
- `canvas.tsx` monta `ActionPropertyPanel` e dispara `openNodeProperties`
- Context menu / node frame: “Detalhes operacionais”
- Comentários abertos via `onOpenComments` / `NodeCommentPopover` no parent (`approved-view` / flowchart index)

</code_context>

<specifics>
## Specific Ideas

Usuário pediu explicitamente a mesma liberdade da caixa de comentários: navegar no fluxograma enquanto analisa/edita detalhes operacionais, sem bloqueio de tela.

</specifics>

<deferred>
## Deferred Ideas

- Converter `SubprocessPropertyPanel` para não-modal (follow-up / Phase 48+)
- Autosave a cada blur/change sem botão Salvar
- Phase 48: UX Subprocesso — agrupamento espacial e toolbar maior

</deferred>
