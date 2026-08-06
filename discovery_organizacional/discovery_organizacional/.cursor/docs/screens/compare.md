# Tela: `/compare`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/compare/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/compare` |
| Arquivo | `src/app/compare/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` |

## Objetivo de produto

Comparar lado a lado 2–4 processos com scores (PA, FTE, ROI, categorias de viabilidade).

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `allProcesses`, `selected` (max 4), `loading` | Seleção e dados |
| `useMemo` | Processos scored + subset selecionado |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getProcesses()` | Mount |

## Fluxos de usuário

1. Selecionar chips (apenas processos com score)
2. Com ≥2: tabelas Visão Geral + Scores por Categoria
3. Links → `/processes/{id}`

## Edge cases

- Máximo 4 seleções
- 1 selecionado → aviso "selecione mais um"
- Empty se nenhum processo scored
