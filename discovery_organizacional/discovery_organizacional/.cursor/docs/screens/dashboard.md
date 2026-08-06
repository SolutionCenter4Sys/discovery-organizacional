# Tela: `/dashboard`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/dashboard/page.tsx`, `src/components/dashboard/*`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/dashboard` |
| Arquivo | `src/app/dashboard/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` (uso operacional) |

## Objetivo de produto

Visão executiva consolidada: KPIs de discovery, ranking de prioridade, gráficos e relatório executivo com filtros por área, campanha e estágio de pipeline.

## Layout e navegação

- Sidebar: item **Dashboard** (topo)
- Breadcrumb: `Dashboard`
- Abas internas: **Visão Geral** | **Relatório Executivo**

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `data`, `campaigns`, `loading`, `error` | Stats e campanhas |
| `filterArea`, `filterCampaign`, `filterPipeline` | Filtros locais |
| `useEffect` | `getDashboardStats()`, `getCampaigns()` |
| `useMemo` | Áreas derivadas, processos filtrados, stats agregados |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getDashboardStats()` | Mount |
| `getCampaigns()` | Mount |

## Fluxos de usuário

1. Página carrega stats + lista de campanhas
2. **Visão Geral:** aplicar filtros → KPIs + gráficos + ranking (ou empty state com CTA)
3. **Relatório Executivo:** componente `ExecutiveSummary` com dataset completo
4. CTA **Nova Área** → `/campaigns`

## Componentes filhos

- `KpiCards`, `PriorityRanking`, `DashboardCharts`, `CrossReference`, `ExecutiveSummary`
- Ver [../components/dashboard-ui.md](../components/dashboard-ui.md)

## APIs acionadas

| Método | Path | Quando |
|--------|------|--------|
| GET | `/api/dashboard` | Load inicial |
| GET | `/api/campaigns` | Load inicial |

## Edge cases

- Spinner enquanto `loading`
- Mensagem de erro se fetch falhar
- Empty state sem processos mapeados
- Badges de contagem nos filtros + botão limpar filtros
