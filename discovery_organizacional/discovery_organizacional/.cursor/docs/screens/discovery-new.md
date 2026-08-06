# Tela: `/discovery/new` (legado)

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/discovery/new/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/discovery/new` |
| Arquivo | `src/app/discovery/new/page.tsx` |
| Auth | Protegida |

## Objetivo de produto

Rota **legada** — mesmo comportamento que `/import`: redirect para `/campaigns`.

## Estado e efeitos

`router.replace("/campaigns")` + loader.

## Fluxos de usuário

Acesso → spinner → `/campaigns`
