# Tela: `/pipeline`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/pipeline/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/pipeline` |
| Arquivo | `src/app/pipeline/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` |

## Objetivo de produto

Kanban drag-and-drop do ciclo de vida do processo (`created` → `automated`) com KPIs de pipeline e ROI agregado.

## Layout e navegação

- Sidebar: **ANÁLISE → Pipeline**
- 7 colunas fixas alinhadas a `PROCESS_STAGE_ORDER`
- KPIs no topo

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `processes`, `loading` | Dados kanban |
| DnD | `activeId`, `dragTilt` via `@dnd-kit/core` |
| `handleDragEnd` | `updateProcessStageHttp(id, stage, { skipValidation: true })` |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getProcesses()` | Mount |
| `updateProcessStageHttp()` | Após drag |

## Fluxos de usuário

1. Carrega todos processos com scores
2. Arrastar card entre colunas → PATCH stage (otimista)
3. Click card → `/processes/{id}`

## Componentes filhos

- `KanbanColumn`, `KanbanCard`

## APIs acionadas

| Método | Path |
|--------|------|
| GET | `/api/processes` |
| PATCH | `/api/processes/{id}/stage` |

## Edge cases

- Update otimista com rollback se API falhar
- Loading spinner inicial
- Colunas mapeadas a `ProcessStage` enum
