# Tela: `/login`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/login/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/login` |
| Arquivo | `src/app/login/page.tsx` |
| Auth | **Pública** |
| Layout | Sem sidebar — `AppShell` bypass |

## Objetivo de produto

Autenticação email/senha (login e signup) com redirect pós-auth para rota original (`?next=`).

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `email`, `password`, `loading`, `error`, `isSignUp` | Form |
| Query `next` | Destino pós-login (default `/dashboard`) |
| `useEffect` | `getSession()` → auto-redirect se já logado |

## Dados (`supabase-auth`)

| Função | Quando |
|--------|--------|
| `getSession()` | Check sessão existente |
| `signIn(email, password)` | Submit login |
| `signUp(email, password)` | Submit signup |

## Fluxos de usuário

1. Form login ou toggle **Criar conta**
2. Sucesso → `window.location.assign(next || '/dashboard')`
3. Sessão existente → redirect imediato

## APIs acionadas

| Método | Path |
|--------|------|
| GET | `/api/auth/session` |
| POST | `/api/auth/session` |

Ver [../api/auth-session.md](../api/auth-session.md).

## Edge cases

- `?next=` preservado (ex.: respondente vindo de `/d/[slug]`)
- `Suspense` fallback no form
- Erros em português
- Domínio de email validado em homologação (`password-policy`)
