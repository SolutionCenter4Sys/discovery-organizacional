# Tela: `/report`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/report/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/report` |
| Arquivo | `src/app/report/page.tsx` |
| Auth | Protegida |
| Sidebar label | **Resumo** (seção DECISÃO) |

## Objetivo de produto

Snapshot executivo: KPIs, top 3 oportunidades, breakdown por área e perfil médio de viabilidade — versão estática complementar ao dashboard.

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `processes`, `campaigns`, `loading` | Agregações |
| `useMemo` | top3, médias por categoria, `byArea` |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getDashboardStats()` | Mount |
| `getCampaigns()` | Mount |

## APIs acionadas

| Método | Path |
|--------|------|
| GET | `/api/dashboard` |
| GET | `/api/campaigns` |

## Edge cases

- Loading spinner
- Formatação monetária compacta (K/M)
- Link para relatório completo no Dashboard
