# Tela: `/import` (legado)

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/import/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/import` |
| Arquivo | `src/app/import/page.tsx` |
| Auth | Protegida |

## Objetivo de produto

Rota **legada** — redireciona para gestão de áreas (`/campaigns`). Importação em lote via IA existe em API `/api/batch-import` mas UI foi consolidada em campanhas/processos.

## Estado e efeitos

`useEffect` → `router.replace("/campaigns")` — spinner inline.

## Fluxos de usuário

1. Acesso `/import`
2. Spinner breve
3. Redirect client-side para `/campaigns`

## Edge cases

- Nenhuma API chamada
- Bookmarks antigos ainda funcionam via redirect
