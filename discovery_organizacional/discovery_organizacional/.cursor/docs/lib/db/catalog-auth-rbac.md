# DB — Catalog, Auth e RBAC

**Última revisão:** 2026-06-22  
**Fontes:** `catalog-queries.ts`, `auth.ts`, `require-auth.ts`, `users-queries.ts`, `process-access.ts`, `org-queries.ts`, `pool.ts`

---

## Pool (`pool.ts`)

### pool (singleton)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Conexões PostgreSQL server-side |
| Config | `DATABASE_URL`, `DATABASE_SSL`, max 10 |
| Invariante | Listener `'error'` obrigatório |
| Erro | Lança se `DATABASE_URL` ausente |

---

## Catálogo (`catalog-queries.ts`)

Escopo: `organization_id = getOrganizationId()` em todas as queries.

| Função | Tabelas | Notas |
|--------|---------|-------|
| `listCatalogAreas` / `getCatalogArea` | `catalog_areas` | |
| `createCatalogArea` | | Unicidade nome case-insensitive |
| `updateCatalogArea` / `deleteCatalogArea` | | Whitelist name/code/color |
| `listCatalogSystems` / `getCatalogSystem` | `catalog_systems` | |
| `createCatalogSystem` | | `normalizeCatalogName`; icon default Database |
| `updateCatalogSystem` / `deleteCatalogSystem` | | |
| `countProcessesUsingSystem` | `process_flowcharts` | Match nome em array `systems[]` |
| `listCatalogSystemsWithUsage` | + `processes` | jsonb_agg processos |
| `listCatalogResponsibles` | `catalog_responsibles`, `catalog_areas` | Filtro `area_id` opcional |
| CRUD responsibles | | `assertAreaInOrg` se area_id |

**Stub:** `countProcessesUsingArea` retorna 0 (join table futura).

---

## Sessão (`auth.ts`)

### makeCookieHeader(session)

- Cookie `sid` HttpOnly, SameSite=Lax, 30 dias, Secure em prod
- Payload `{ userId, email }` base64url + HMAC SHA-256 (`SESSION_SECRET`)

### getSession(req)

- Verifica assinatura `timingSafeEqual`
- Retorna `null` se ausente/tampered

---

## RBAC (`require-auth.ts`)

### requireAuth(req, { roles? })

1. `getSession` → 401
2. `getUserById` → 401 se removido
3. Checa `roles` → 403

Lança **`AuthError`** com status 401/403.

### assertProcessAccess(userId, role, processId)

- `admin` / `analista` → pass
- `respondente` → `owner_user_id` deve coincidir

---

## Usuários (`users-queries.ts`)

| Função | Objetivo |
|--------|----------|
| `findUserByEmail` / `getUserById` | Login e sessão |
| `createUser` | bcrypt hash |
| `updateUserRole` | Admin settings |
| `listUsers` | Sem password_hash |
| `linkProcessOwner` | Respondente ownership |
| `hashPassword` / `verifyPassword` | Re-export bcrypt helpers |

---

## Organização (`org-queries.ts`)

### getOrganizationById(id)

- SELECT `organizations`; engole erro → `null`

**Runtime tenant:** `getOrganizationId()` em `src/lib/org/context.ts` lê `ORG_ID` env.

---

## Padrões de erro

| Padrão | Exemplo |
|--------|---------|
| `Error` PT | Nome catálogo duplicado |
| `AuthError` | 401/403 handlers |
| `null` | get by id not found |
