# UI — Fluxograma AS-IS

**Última revisão:** 2026-07-10  
**Fontes:** `src/components/processes/flowchart/**`

## Orquestrador

### ProcessFlowchart (`index.tsx`)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Máquina de estados + bootstrap human-first |
| Lógica | Load `getFlowchart`; se null → `startBlankFlowchart`; render `ApprovedView` |
| Premissa | Editor **sempre** acessível; IA não bloqueia |

### ApprovedView (`approved-view.tsx`)

Shell do editor: toolbar, canvas, painéis IA, export, Miro picker, publish.

### FlowchartEditor (`editor/`)

- `canvas.tsx` — React Flow `@xyflow/react`
- `toolbar.tsx`, `node-context-menu.tsx`
- Node types: start, end, action, decision, subprocess, system, data, lane, dense-card
- Edge: `editable-edge.tsx`
- **Subprocesso (v2.9 Phase 48):** header minimal com ícone+título inline, sem barra sólida; accent strip à esquerda. A cor custom usa presets no toolbar/painel e persiste em `FlowNodeData.accent_color`; seleção continua usando `--c-accent`. Métricas ficam só no `SubprocessPropertyPanel`.
- **Subprocesso (v2.9 Phase 51):** no drop, `syncSubflowMembership` reparenta/unparenta por centro do card no bbox (mover o grupo sob cards ou cards para dentro/fora). Sem `extent: "parent"`. Toolbar do SubprocessNode: botões `h-9`, offset 12.

## Painéis e dialogs

| Componente | Função |
|------------|--------|
| `node-comment-popover.tsx` | Comentários flutuantes (não-modal) |
| `action-property-panel.tsx` | Detalhes operacionais flutuantes (não-modal, Phase 49) |
| `subprocess-property-panel.tsx` | Grupo de automação (Sheet) |
| `ai-apply-preview-dialog.tsx` | Preview accept IA |
| `import-preview-dialog.tsx` | Preview import visual |
| `publish-version-dialog.tsx` | Publish com change note |
| `autosave-conflict-dialog.tsx` | Merge 409 |
| `bpm-lint-panel.tsx` | Linter BPM |
| `miro-picker.tsx` | Seleção frame Miro |
| `export-menu.tsx` | PDF/Mermaid/XLSX client |
| `version-view-panel.tsx` | Histórico versões |
| `mindmap-view.tsx` | Modo mindmap |

## Estados IA (metadados — não bloqueiam editor)

| status | Significado |
|--------|-------------|
| `approved` | Default — editor ativo |
| `insufficient` | Faltam inputs (painel IA) |
| `coherent` | Pronto para review |
| `reviewing` | Formulário revisão |
| `superseded` | Versão antiga |

Ver [../api/flowchart-endpoints.md](../api/flowchart-endpoints.md), [../lib/agents/flowchart-pipeline.md](../lib/agents/flowchart-pipeline.md).

## Invariantes

- Mermaid sempre `flowchart LR`
- `reactflow_json` canônico na edição
- Uma versão ativa por processo

## Visualização simples

Toggle na `OperationalMetricsBar` (topo do canvas) — preferência **só de sessão** (`useState` em `canvas.tsx`; não entra em `reactflow_json`, draft nem localStorage).

| Controle | Efeito |
|----------|--------|
| **Visualização simples** ON | Oculta duração (⏱) e SLA nos cards; força animação de transferência OFF; toggle **Animações** fica disabled (preferência preservada) |
| **Animações** | Override fino de partículas nas edges com frequência — só vale quando simples OFF |

**Permanece visível:** responsável/sistemas nos cards; chips Σ esforço / lead time / coverage na barra; Σ do header do subprocesso; labels de frequência nas edges.

**Flags efêmeras (render-only):** `__simpleView` em nós/edges e `__globalTransferAnimations` efetivo (`!simpleView && showTransferAnimationsGlobal`) — stripadas por `stripUiEphemeralFields` no persist (`toFlowNode` / `toFlowEdge`).

Arquivos-chave: `operational-metrics-bar.tsx`, `canvas.tsx`, `node-operational-badges.tsx`, `edge-frequency.ts` (`shouldAnimateTransfer({ simpleView })`).
