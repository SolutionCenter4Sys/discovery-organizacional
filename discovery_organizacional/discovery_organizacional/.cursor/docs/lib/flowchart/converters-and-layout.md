# Flowchart — Conversores e Layout

**Última revisão:** 2026-07-10  
**Fonte:** `src/lib/flowchart/*`, `src/lib/mermaid-bpm.ts`

---

## Conversão bidirecional

### reactFlowToMermaid(json)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Derivar Mermaid `flowchart LR` do JSON canônico |
| Invariante | Sempre LR; formas BPM ({}, [], etc.) |
| Chamadores | Autosave, publish, import persist |

### mermaidToReactFlow(definition)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Migrar legado Mermaid-only → canvas editável |
| Rota | POST `.../flowchart/migrate` |
| Nota | Import visual **não** usa inverso — usa ImportGraph |

---

## Layout

### applyDagreLayout(json, direction?)

Layout automático via `@dagrejs/dagre`. Default direction `LR`.

### applySwimlaneLayout / swimlane-layout.ts

Posicionamento de nós dentro de lanes.

---

## Utilitários

| Módulo | Função |
|--------|--------|
| `node-palette.ts` | Tipos de nó editáveis + registry |
| `infer-node-type.ts` | Legado label-based (não usar no import) |
| `diff-flowchart.ts` / `semantic-diff.ts` | Diff entre versões |
| `mark-ai-reviewed.ts` | Marca nós revisados humanamente |
| `flow-to-markmap.ts` | Conversão mindmap |
| `subprocess-visual-style.ts` | Presets e estilo seguro para accent color do subprocesso |

### Accent color de subprocesso

`FlowNodeData.accent_color` é opcional e vale apenas para o canvas React Flow. O migrador `migrate-reactflow-json.ts` preserva somente strings no formato `#RRGGBB`; valores inválidos são omitidos.

Mermaid não recebe mapeamento de cor: `reactFlowToMermaid` segue gerando `flowchart LR` e `classDef` sem refletir `accent_color`.

---

## BPM lint

`lintBpmConventions(mermaid)` em `mermaid-bpm.ts` — usado por hooks e agentes (retry se falhar).
