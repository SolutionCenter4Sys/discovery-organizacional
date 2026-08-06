# Phase 15: Visual Refresh + Paleta - Context

**Gathered:** 2026-06-24
**Status:** Ready for planning
**Mode:** Auto-generated (parallel planning while Phase 12 executes — ROADMAP spec accepted)

<domain>
## Phase Boundary

Cards com personalidade visual clara; paleta lateral funcional. DSGN-03 (cores vivas), DSGN-04 (selo IA), UI-03 (FlowToolbar scroll/layout).

</domain>

<decisions>
## Implementation Decisions

### DSGN-03 — Tokens e cards
- Refrescar `--flow-node-*` em `globals.css` — fills mais saturados, legíveis no dark theme
- Borda fina ou sombra em vez de contorno grosso colorido em `node-frame.tsx`
- Manter `NODE_PALETTE` como fonte única de cores por tipo
- Não quebrar `--flow-diff-*` para diff de versões
- Contraste WCAG razoável no dark theme

### DSGN-04 — Selo IA
- Nós com `source: ai-generated` exibem selo Bot consistente (import + pipeline IA)
- Audit `graphToReactFlow` / import para garantir `source` correto
- Nós human não devem parecer "cinza morto" — diferenciar por tipo, não por apagamento

### UI-03 — FlowToolbar
- Paleta lateral com scroll interno — todas as ações visíveis (publicação incluída)
- Remover accent bar superior dos botões de tipo na paleta
- Layout em `FlowToolbar` / sidebar do editor

### Claude's Discretion
- Pode executar em paralelo com 13–14 após Phase 12 (ROADMAP permite)
- Wave 1 paralelo: 15-01 tokens + 15-02 source audit

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `globals.css` — `--flow-node-*`, `--flow-diff-*`
- `node-frame.tsx`, `node-palette.ts` — NODE_PALETTE
- `FlowToolbar` / editor sidebar components
- Phase 8 UI-SPEC e tokens blueprint como baseline

### Established Patterns
- `source` em `FlowNodeData`: human | ai-generated | ai-reviewed
- Badge Bot já existe parcialmente — auditar consistência

### Integration Points
- Depende tokens Phase 8; pode paralelizar execução após Phase 12

</code_context>

<specifics>
## Specific Ideas

UAT itens 3, 8, 9: cards cinza, cores mortas, paleta cortada com accent bar.

</specifics>

<deferred>
## Deferred Ideas

None.

</deferred>
