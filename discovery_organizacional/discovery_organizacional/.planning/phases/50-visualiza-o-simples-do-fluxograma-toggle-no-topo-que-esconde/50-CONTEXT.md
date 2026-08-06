# Phase 50: Visualização simples do fluxograma - Context

**Gathered:** 2026-07-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Toggle no topo da visão do editor (`OperationalMetricsBar`) para **“Visualização simples”**: esconde duração e SLA no chrome dos nós e desliga a animação de transferência nas edges. Não apaga dados do grafo; painel de edição continua completo. Preferência só de sessão. Controles como botões/toggles animados (não checkbox nativo). Checkbox/toggle de animações permanece separado.

</domain>

<decisions>
## Implementation Decisions

### Controle e UX
- Toggle na `OperationalMetricsBar` (topo do canvas)
- Controle único rotulado **“Visualização simples”**
- Default: completa (simples OFF)
- Manter os dois controles: visualização simples **e** override fino de animações de transferência
- Controles como **botão/toggle animado** (não `<input type="checkbox">` nativo) — aplica-se a ambos

### O que some no modo simples
- Esconder duração (⏱) nos cards
- Esconder SLA nos cards
- Manter responsável / sistemas nos cards
- Manter barra Σ esforço / lead time no topo

### Persistência e interação dos toggles
- Preferência só sessão (`useState`) — igual às animações hoje
- Simples ON força animação OFF (AND lógico: anima só se simples OFF **e** toggle animação ON)
- Com simples ON, toggle de animação fica **disabled**
- Painel de edição (duração/SLA) continua editável

### Escopo e regressão
- Manter Σ do grupo no header do subprocesso
- Manter labels de frequência nas edges — só some a animação
- Testes unitários: badges + `shouldAnimateTransfer` com flag simples
- Atualizar docs `.cursor/docs` da UI do fluxograma

### Claude's Discretion
- Visual do botão toggle (ícones, micro-animação CSS) alinhado ao design system Foursys existente
- Prop drilling vs React context para `simpleView` — preferir o padrão já usado por `__globalTransferAnimations`

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `OperationalMetricsBar` — topo do canvas; já tem toggle de animações
- `NodeOperationalBadges` — duração/SLA/responsável/sistemas
- `shouldAnimateTransfer` + `__globalTransferAnimations` em edges
- `showTransferAnimationsGlobal` em `canvas.tsx` (`useState(true)`)

### Established Patterns
- Flags de view injetadas em edge data só na renderização (não autosave)
- Chrome operacional em `NodeFrame` via `NodeOperationalBadges`
- shadcn/ui + tokens `--foursys-*` / `--flow-node-*`

### Integration Points
- `canvas.tsx` → `OperationalMetricsBar` + edges com `__globalTransferAnimations`
- `node-frame.tsx` → badges
- `editable-edge.tsx` → `shouldAnimateTransfer`
- Docs: `.cursor/docs/components/flowchart-ui.md`

</code_context>

<specifics>
## Specific Ideas

- Usuário pediu explicitamente controles mais evoluídos (“botãozinho com animação”) em vez de checkbox simples
- Pedido original: opção no topo que desativa SLA, tempo de execução e animação de transferência

</specifics>

<deferred>
## Deferred Ideas

- Persistência em localStorage / por usuário
- Esconder barra de métricas ou Σ do subprocesso no modo simples
- Esconder labels de frequência nas edges
- Absorver o toggle de animações dentro do modo simples (rejeitado — manter os dois)

</deferred>
