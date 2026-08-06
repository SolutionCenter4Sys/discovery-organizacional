# Tela: `/simulator`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/simulator/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/simulator` |
| Arquivo | `src/app/simulator/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` |

## Objetivo de produto

Simulador what-if de automação: saving, investimento, payback e projeção 3 anos com seleção de processos.

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `processes`, `loading`, `params` | Dados + taxas horárias, horas/robô, IDs selecionados |
| `useEffect` | `getProcesses()` + pré-seleciona top 5 por PA |
| `useMemo` | `SimulationResult` 100% client-side |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getProcesses()` | Mount |

## Fluxos de usuário

1. Ajustar parâmetros financeiros
2. Selecionar processos (toggle ou Top 3/5/10/Todos)
3. Ver projeção anual e 3 anos

## Edge cases

- Sem processos scored → empty state
- Cálculo não persiste no servidor
