# Tela: `/` (redirect raiz)

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/` |
| Arquivo | `src/app/page.tsx` |
| Auth | Protegida (proxy redireciona para login se sem sessão) |
| Roles | Qualquer usuário autenticado |

## Objetivo de produto

Atalho de entrada da aplicação: envia o usuário direto ao dashboard executivo.

## Layout e navegação

Server Component sem layout próprio — herda `AppShell` via `layout.tsx`. Não renderiza UI.

## Estado e efeitos

Nenhum — usa `redirect("/dashboard")` do Next.js no server.

## Dados

Nenhuma chamada a `supabase-queries`.

## Fluxos de usuário

1. Usuário acessa `/`
2. Redirect HTTP imediato para `/dashboard`
3. Se não autenticado, proxy intercepta e envia para `/login?next=/dashboard`

## Componentes filhos

Nenhum.

## APIs acionadas

Nenhuma.

## Edge cases

- Redirect em cadeia: `/` → `/dashboard` → `/login?next=/dashboard` quando sem cookie `sid`
