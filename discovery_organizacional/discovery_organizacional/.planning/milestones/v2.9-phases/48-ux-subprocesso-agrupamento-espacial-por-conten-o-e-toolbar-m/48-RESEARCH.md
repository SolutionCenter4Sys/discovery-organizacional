# Phase 48 — Research (brief)

**Status:** CONTEXT.md is authoritative. This note records stack patterns and discretion choices for executors.

## Standard stack

| Concern | Approach |
|---------|----------|
| Persistência | `setNodes` → autosave draft / publish (`reactflow_json` canônico) |
| Allowlist | `migrateNodeData` em `migrate-reactflow-json.ts` (campos desconhecidos são dropados) |
| Estilo visual | Tokens CSS `--flow-subflow-*`; override via inline `style` |
| Analogia | `edge-visual-styles.ts` — helper puro de merge de estilo |
| Testes | Vitest em `src/lib/flowchart/*.test.ts` |

## Discretion locked by planner

| Item | Choice | Rationale |
|------|--------|-----------|
| Campo | `accent_color?: string` (`#RRGGBB`) | Alinha a ROADMAP (`accent_color`); flat, fácil de allowlistar |
| Reset | omitir / `undefined` | Nós sem campo = tokens CSS atuais |
| Presets | 8 hex Foursys + palette de nós | Violet default, navy, orange, cyan, green, amber, teal, pink |
| Fill | accent hex com alpha fixo `0.16` | Espelha `--flow-subflow-bg` |
| Validação | só `/^#[0-9A-Fa-f]{6}$/` no migrador e helper | Evita CSS injection via JSON |

## Out of scope (deferred)

Agrupamento espacial, toolbar maior além de swatches, multi-select, Mermaid color, Phase 49 floating panel, cores em outros tipos de nó.

## Pitfalls

1. Esquecer allowlist no migrador → cor some no reload.
2. Aplicar cor custom na borda **e** na seleção → seleção deve continuar `--c-accent`.
3. Alterar `reactFlowToMermaid` classDefs — **proibido** nesta fase.
4. Remover métricas do chrome sem garantir que o painel (Link2) ainda as mostra.
