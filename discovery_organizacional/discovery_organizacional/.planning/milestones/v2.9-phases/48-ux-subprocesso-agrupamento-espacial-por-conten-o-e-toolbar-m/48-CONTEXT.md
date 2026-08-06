# Phase 48: UX Subprocesso — agrupamento espacial por contenção e toolbar maior - Context

**Gathered:** 2026-07-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Melhorar a UX do subprocesso no editor React Flow para que o agrupamento funcione por contenção espacial (como seleção em grupo): mover o subprocesso sob cards ou mover cards para dentro/fora reparenta automaticamente no drop. Aumentar a toolbar (caixa de opções) do SubprocessNode. Sem mudanças de schema/API — só comportamento de parenting e chrome UI.

</domain>

<decisions>
## Implementation Decisions

### Regra de contenção espacial
- Critério: centro do card dentro do bbox do subprocesso (reusar `findSubflowParentAt` / `nodeAbsoluteCenter`)
- Ao mover o subprocesso: no drop, reparenta todos os elegíveis cujo centro cai dentro; unparenta filhos cujo centro saiu
- Tipos elegíveis: action/decision/etc. — nunca lane nem outro subprocesso
- Feedback: só no drop (sem highlight live durante drag)

### Liberdade de movimento (cards ↔ subprocesso)
- Arrastar card para fora do bbox → `clearParent` no drop
- Remover `extent: "parent"` no assign — card pode sair livremente; reparent só no drop
- Filhos com parentId acompanham o pai (RF nativo); no drop do subprocesso recalcula quem entrou/saiu
- Hint vazio: atualizar para “Mova o grupo sobre os cards ou arraste cards para dentro”

### Toolbar (caixa de opções)
- Botões `h-9 w-9` + ícones `h-4 w-4`
- Escopo: só toolbar do SubprocessNode (não NodeFrame)
- Padding do container: `px-1.5 py-1` + `gap-1`
- Offset da toolbar: `offset={12}`

### Claude's Discretion
- Extração de helper puro `syncSubflowMembership` (ou similar) em `subflow-utils.ts` vs lógica inline no canvas — preferir módulo puro testável
- Atualizar testes Vitest existentes em `subflow-utils.test.ts` e, se necessário, ajustar asserts de `extent`

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/lib/flowchart/subflow-utils.ts` — `findSubflowParentAt`, `assignParentAtPoint`, `clearParent`, `nodeAbsoluteCenter`, `sortNodesParentsFirst`
- `src/components/processes/flowchart/editor/canvas.tsx` — `handleNodeDragStopFlow` (hoje early-return em subprocess)
- `src/components/processes/flowchart/editor/node-types/subprocess-node.tsx` — NodeToolbar + hint vazio

### Established Patterns
- Parenting via `parentId`/`parentNode` + posição relativa no drop
- RF exige pais antes dos filhos (`sortNodesParentsFirst`)
- Vitest em `subflow-utils.test.ts` para lógica pura

### Integration Points
- `handleNodeDragStop` → `handleNodeDragStopFlow` no canvas
- `assignParentAtPoint` hoje seta `extent: "parent"` — remover conforme decisão

</code_context>

<specifics>
## Specific Ideas

- Usuário quer liberdade simétrica: mover a caixa sob os cards OU arrastar cards para dentro/fora, mesma lógica de seleção em grupo
- Screenshots mostram toolbar pequena (lápis + link) acima do header “Subprocesso” — deve ficar maior e mais clicável

</specifics>

<deferred>
## Deferred Ideas

- Highlight live durante drag (área 1 Q4 alt)
- Nested subprocesses
- Aumentar toolbar do NodeFrame (ações/decisões)

</deferred>
