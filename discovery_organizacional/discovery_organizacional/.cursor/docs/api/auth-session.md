# API — Auth e Sessão

**Última revisão:** 2026-06-22  
**Fontes:** `src/app/api/auth/session/route.ts`, `src/lib/db/auth.ts`, `src/lib/db/users-queries.ts`

Cookie HTTP-only `sid` (HMAC `SESSION_SECRET`). Rotas de sessão são **públicas no proxy**.

---

## GET /api/auth/session

| Campo | Detalhe |
|-------|---------|
| Auth | Pública |
| Response 200 | `{ session: null }` ou `{ session: { userId, email, role } }` |
| Delegates | `getSession`, `getUserById` |

## POST /api/auth/session

| Campo | Detalhe |
|-------|---------|
| Auth | Pública |
| Body | `{ email, password, mode?: "signup" \| "login", next?: string }` |
| Response | `{ session }` + `Set-Cookie` |
| Lógica | Signup: valida domínio (`isEmailDomainAllowed`), bcrypt; primeiro user → `admin`, demais → `respondente`. Login: `verifyPassword`. Se `next=/chat/{uuid}` → `linkProcessOwner` |
| Erros | 400 validação; 409 email duplicado; 401 credenciais |

## DELETE /api/auth/session

Logout — cookie `Max-Age=0`. Response `{ ok: true }`.

---

## GET /api/users

| Campo | Detalhe |
|-------|---------|
| RBAC | `admin` |
| Delegates | `listUsers` |
| Erros | 401, 403 |

## PATCH /api/users

| Campo | Detalhe |
|-------|---------|
| RBAC | `admin` |
| Body | `{ userId, role: "admin" \| "analista" \| "respondente" }` |
| Delegates | `updateUserRole` |
| Erros | 400, 404 |

Ver tela [../screens/settings.md](../screens/settings.md) para ROI em localStorage.
