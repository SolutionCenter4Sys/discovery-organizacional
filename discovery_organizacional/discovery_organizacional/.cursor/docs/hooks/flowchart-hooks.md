# Hooks — Fluxograma

**Última revisão:** 2026-06-22  
**Fonte:** `src/hooks/*`

---

### useFlowAutosave({ processId, json, debounceMs?, enabled?, expectedGeneration? })

| Campo | Detalhe |
|-------|---------|
| Objetivo | Autosave debounced do canvas React Flow |
| Lógica | Debounce → `saveReactflowJson` com `expected_generation`; status `idle\|saving\|saved\|error` |
| Erros | 409 → expõe conflito para `AutosaveConflictDialog` |
| Arquivo | `use-flow-autosave.ts` |

### useFlowDraft({ processId })

| Campo | Detalhe |
|-------|---------|
| Objetivo | Rascunho local `localStorage` + sync opcional com API draft |
| Helpers | `draftStorageKey`, `readStoredDraft`, `writeStoredDraft`, `isFlowDraftDirty` |
| Arquivo | `use-flow-draft.ts`, `flow-draft-utils.ts` |

### useFlowLanes({ processId, flowchartId })

| Campo | Detalhe |
|-------|---------|
| Objetivo | CRUD swim lanes no modo swimlane |
| APIs | list/create/update/delete lanes |
| Arquivo | `use-flow-lanes.ts` |

### useNodeComments({ processId, flowchartId })

| Campo | Detalhe |
|-------|---------|
| Objetivo | Comentários BPM por nó |
| Arquivo | `use-node-comments.ts` |

### useBpmLintAlerts({ mermaid, enabled? })

| Campo | Detalhe |
|-------|---------|
| Objetivo | Alertas de convenções BPM via `lintBpmConventions` |
| Arquivo | `use-bpm-lint-alerts.ts` |

### persistFlowAutosave (helper)

Função extraída para testes — chama API PUT reactflow.
