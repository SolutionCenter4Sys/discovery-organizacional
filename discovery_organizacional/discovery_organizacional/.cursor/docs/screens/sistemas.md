# Tela: `/sistemas`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/sistemas/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/sistemas` |
| Arquivo | `src/app/sistemas/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` |

## Objetivo de produto

Visão cross-processo dos sistemas cadastrados no catálogo e quais processos os utilizam — apoio à governança de TI e redundâncias.

## Layout e navegação

- Sidebar: **GOVERNANÇA → Sistemas**
- Breadcrumb: `Sistemas`
- Grid de cards expandíveis

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `systems`, `loading` | Lista com usage |
| `expanded` | `Set` de IDs expandidos |
| `useEffect` | `getCatalogSystemsUsage()` |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getCatalogSystemsUsage()` | Mount |

## Fluxos de usuário

1. Carrega sistemas com contagem de processos
2. Expandir card → lista processos vinculados
3. Link processo → `/processes/{id}`

## Componentes filhos

- `Card`, `resolveCatalogIcon`, ícones Lucide

## APIs acionadas

| Método | Path |
|--------|------|
| GET | `/api/catalog/systems/usage` |

## Edge cases

- Loading spinner
- Lista vazia
- Expand desabilitado se `process_count === 0`
