# Tela: `/settings`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/settings/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/settings` |
| Arquivo | `src/app/settings/page.tsx` |
| Auth | Protegida |
| Roles | Seção usuários: **admin** only |

## Objetivo de produto

Configurações de parâmetros ROI/FTE (localStorage) e gestão de usuários/papéis RBAC.

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `config` | Parâmetros ROI (horas, taxas) |
| `sessionRole` | De `getSession()` |
| `users`, `usersLoading`, `usersError` | Admin only |
| `useEffect` | load users se admin |

## Dados

| Fonte | Quando |
|-------|--------|
| `getSession()` | Role |
| `fetch('/api/users')` | Lista usuários (admin) |
| `localStorage` key `roi_config` | Persistência ROI |

## Fluxos de usuário

1. **Todos:** ajustar parâmetros ROI → Salvar → `localStorage`
2. **Admin:** tabela usuários → alterar role via PATCH

## APIs acionadas

| Método | Path | Quem |
|--------|------|------|
| GET | `/api/auth/session` | Todos |
| GET | `/api/users` | Admin |
| PATCH | `/api/users` | Admin |

## Edge cases

- Seção Usuários oculta para não-admin
- ROI **não** persiste no servidor
- `alert` ao salvar ROI
