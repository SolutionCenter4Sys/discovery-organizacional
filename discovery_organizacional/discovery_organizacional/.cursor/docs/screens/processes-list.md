# Tela: `/processes`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/processes/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/processes` |
| Arquivo | `src/app/processes/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` |

## Objetivo de produto

Lista global de processos com busca, filtros de status, flag "IA não revisada" e exportação CSV/XLSX.

## Layout e navegação

- Sidebar: **COLETA → Processos**
- Toolbar: busca, filtros, export, botão novo processo

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `processes`, `responseCounts`, `flowReviewStats`, `loading` | Dados tabela |
| `search`, `statusFilter`, `unreviewedOnly` | Filtros locais |
| `exportingXlsx` | Estado export |
| `loadProcesses()` | fetch agregado |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getProcesses()` | Load |
| `getResponseCounts()` | Colunas completude |
| `getFlowchartReviewStats()` | Flag revisão IA |

## Fluxos de usuário

1. Tabela com filtros client-side
2. Excluir processo (confirm)
3. Export CSV ou XLSX (helpers client-side)
4. **Novo processo** → `/processes/new`
5. Click linha → `/processes/{id}`

## Componentes filhos

- `ProcessTable`
- `exportProcessesToCSV`, `exportProcessesToXLSX`

## APIs acionadas

| Método | Path |
|--------|------|
| GET | `/api/processes` |
| GET | `/api/dashboard/response-counts` |
| GET | `/api/flowchart/review-stats` |
| DELETE | `/api/processes/{id}` |

## Edge cases

- Delete com `confirm`/`alert`
- Filtro `unreviewedOnly` repassado ao `ProcessTable`
- XLSX async com spinner
