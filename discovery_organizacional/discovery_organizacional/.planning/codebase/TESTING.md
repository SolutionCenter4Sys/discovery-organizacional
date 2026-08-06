# Testing Patterns

**Analysis Date:** 2026-06-16

## Test Framework

**Runner:**
- **Vitest** ^3.2.4
- Config: `vitest.config.ts`

**Assertion Library:**
- Vitest built-in (`expect`, `describe`, `it`)

**Run Commands:**
```bash
npm test              # vitest run — suite completa (33 arquivos)
npx vitest            # modo watch (não exposto em package.json scripts)
npx vitest run <path> # arquivo ou pasta específica
```

**Config highlights** (`vitest.config.ts`):
- `environment: "node"` — sem jsdom; testes de UI são estruturais ou de lógica pura, não render React.
- `pool: "forks"` — isolamento por processo.
- Alias `@` → `./src` (espelha `tsconfig.json`).
- `server.deps.external: ["bcrypt"]` — módulo nativo tratado como external no runner.

## Test File Organization

**Location:**
- **Co-located** ao código fonte: `*.test.ts` ou `*.test.tsx` ao lado do módulo testado.
- Exemplos:
  - `src/lib/db/require-auth.ts` → `src/lib/db/require-auth.test.ts`
  - `src/app/api/auth/session/route.ts` → `src/app/api/auth/session/route.test.ts`
  - `scripts/migration-helpers.mjs` → `scripts/migrate.test.ts`

**Naming:**
- Sufixo `.test.ts` / `.test.tsx` (não `.spec.*`).

**Structure:**
```
src/
  lib/db/
    queries.ts
    queries.test.ts
  app/api/processes/
    route.ts
    route.test.ts
  hooks/
    use-flow-autosave.ts
    use-flow-autosave.test.ts
scripts/
  migration-helpers.mjs
  migrate.test.ts
```

**Fixtures:**
- Diretório `__fixtures__/` colocado junto ao domínio testado.
- Exemplo: `src/lib/flowchart/__fixtures__/sample-reactflow.json` consumido por `round-trip.test.ts`.

## Test Structure

**Suite Organization:**
```typescript
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));

import { pool } from "./pool";
import { listCatalogAreas } from "./catalog-queries";

const mockedQuery = vi.mocked(pool.query);

describe("catalog-queries areas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("listCatalogAreas SQL includes WHERE organization_id = $1", async () => {
    mockedQuery.mockResolvedValue({ rows: [], rowCount: 0 } as never);
    await listCatalogAreas("org-test-uuid");
    expect(String(mockedQuery.mock.calls[0]?.[0])).toContain("WHERE organization_id = $1");
  });
});
```
Padrão real de `src/lib/db/catalog-queries.test.ts`.

**Patterns:**
- **Setup:** `beforeEach(() => vi.clearAllMocks())` em testes com mocks.
- **Env vars:** `beforeEach`/`afterEach` para `process.env.SESSION_SECRET`, `process.env.APP_ENV` (`src/lib/db/auth.test.ts`).
- **Teardown:** `afterEach` limpa env quando alterado.
- **Assertion:** `expect(...).toEqual`, `.toMatchObject`, `.rejects.toMatchObject`, `.toContain` para SQL strings.
- **Async:** handlers de rota testados com `await POST(req)` + `expect(res.status).toBe(200)`.

## Mocking

**Framework:** Vitest `vi.mock`, `vi.fn`, `vi.mocked`.

**Patterns:**

**1. Mock de módulos DB (pool):**
```typescript
vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));
const mockedQuery = vi.mocked(pool.query);
```
Usado em `src/lib/db/catalog-queries.test.ts`, `src/lib/db/queries.test.ts`.

**2. Mock de Next.js server:**
Classes inline `MockNextRequest` / `MockNextResponse` em cada arquivo de teste de rota — não há helper compartilhado.
Ver `src/app/api/auth/session/route.test.ts`, `src/proxy.test.ts`.

**3. Mock de dependências com factory tipada:**
```typescript
vi.mock("@/lib/db/users-queries", () => ({
  countUsers: vi.fn(),
  createUser: vi.fn(),
  findUserByEmail: vi.fn(),
}));
import { countUsers } from "@/lib/db/users-queries";
const mockedCountUsers = vi.mocked(countUsers);
```

**4. Mock parcial de layout (evitar dagre em round-trip):**
```typescript
vi.mock("./layout-dagre", () => ({
  applyDagreLayout: <T extends { position: { x: number; y: number } }>(nodes: T[]) => nodes,
}));
```
Ver `src/lib/flowchart/round-trip.test.ts`.

**5. Injeção de fetch em lógica extraída:**
`persistFlowAutosave({ ..., fetchFn: fetchMock })` — hook testado via função pura em `src/hooks/use-flow-autosave.test.ts`.

**What to Mock:**
- `pool.query` e queries DB em testes unitários de camada query.
- `getSession`, `getUserById`, `requireAuth` em testes de rotas.
- `next/server` (`NextRequest`, `NextResponse`) em todos os testes de Route Handlers.
- OpenAI e agentes — preferir testar conversores/lógica pura; rotas de agente mockam queries + OpenAI indiretamente.
- `fs`/`client` injetados em helpers de migration (`scripts/migrate.test.ts`).

**What NOT to Mock:**
- Lógica pura de domínio quando testável sem I/O (`semantic-diff.test.ts`, `round-trip.test.ts`, `password-policy.test.ts`).
- Funções espelhadas copiadas do componente quando o objetivo é validar contrato de comportamento (ver padrão abaixo).

## Fixtures and Factories

**Test Data:**
- Objetos inline no arquivo de teste para entidades pequenas:
  ```typescript
  const baseProcess = {
    id: "p1",
    status: "pending" as const,
    // ...
    scores: null,
  };
  ```
  Ver `src/app/processes/[id]/page.test.tsx`.
- JSON estático em `__fixtures__/` para grafos React Flow grandes.
- UUIDs fixos válidos: `"550e8400-e29b-41d4-a716-446655440000"`.

**Location:**
- Fixtures JSON: `src/lib/flowchart/__fixtures__/`
- Factories inline: dentro de cada `*.test.ts` (sem diretório `test/factories/` centralizado).

## Coverage

**Requirements:** Nenhum target de cobertura configurado ou enforced em CI.

**View Coverage:**
```bash
npx vitest run --coverage   # requer @vitest/coverage-v8 (não instalado atualmente)
```
Coverage não está presente em `devDependencies` — adicionar pacote antes de usar.

**Current state (2026-06-16):**
- 33 arquivos de teste.
- ~110 testes passando; 3 falhas em `scripts/migrate.test.ts` (mock incompleto de `ensureDefaultOrganization`).

## Test Types

**Unit Tests:**
- Domínio puro: conversores Mermaid ↔ React Flow, diff de fluxograma, password policy, auth HMAC.
- Queries DB: assertam SQL e parâmetros via mock de `pool.query`.
- Auth guards: `requireAuth` com cenários 401/403/200.
- Scripts: `migration-helpers.mjs`, `load-env.test.ts`.

**Integration Tests:**
- Route Handlers: importam `GET`/`POST`/`PUT` diretamente, mockam DB/auth, assertam status + body + side effects (`mockedCreateUser.toHaveBeenCalledWith`).
- Exemplos: `src/app/api/auth/session/route.test.ts`, `src/app/api/processes/[id]/flowchart/publish/route.test.ts`.

**Structural / Meta Tests:**
- **`src/app/api/guard-coverage.test.ts`** — percorre `src/app/api/**/route.ts` via `fs`, exige `requireAuth` em ≥45 handlers protegidos.
- **`src/app/processes/[id]/page.test.tsx`** — duplica função `getActiveStep` com comentário de sincronização manual; lê `page.tsx` com `readFileSync` e asserta regex no source (`useState<StepId>(initial.step)`).
- **`src/proxy.test.ts`** — testa middleware de proxy com mocks de sessão.

**E2E Tests:**
- **Not used** — sem Playwright, Cypress ou `@testing-library/react`.
- Componentes React não são montados em testes; validação visual é manual.

## Common Patterns

**Async Testing:**
```typescript
await expect(requireAuth(mockReq())).rejects.toMatchObject({
  status: 401,
  message: "Não autenticado",
});
```

**Error Testing:**
```typescript
await expect(
  createCatalogArea({ name: "Financeiro" }, "org-test-uuid")
).rejects.toThrow(/já existe/i);
```

**Route response testing:**
```typescript
const res = await POST(req);
expect(res.status).toBe(200);
const setCookie = res.headers.get("Set-Cookie");
expect(setCookie).toContain("sid=");
expect(mockedCreateUser).toHaveBeenCalledWith(
  expect.objectContaining({ role: "admin" })
);
```

**SQL contract testing:**
```typescript
const sql = String(mockedQuery.mock.calls[0]?.[0] ?? "");
expect(sql).toContain("WHERE organization_id = $1");
expect(mockedQuery.mock.calls[0]?.[1]).toEqual(["org-test-uuid"]);
```

**Documented lossy behavior:**
Testes de round-trip documentam campos intencionalmente não assertados (position, edge.id, ai_run_id) em comentário de cabeçalho — ver `src/lib/flowchart/round-trip.test.ts`.

## Where to Add New Tests

| Tipo de código | Arquivo de teste | Abordagem |
|----------------|------------------|-----------|
| Nova query em `src/lib/db/` | `*.test.ts` co-located | Mock `pool.query`, assert SQL + params |
| Nova rota em `src/app/api/` | `route.test.ts` co-located | Mock DB/auth + MockNextRequest; atualizar `guard-coverage.test.ts` se rota protegida |
| Conversor/lógica pura em `src/lib/` | `*.test.ts` co-located | Sem mocks ou mock mínimo |
| Novo hook com I/O | Extrair função pura (ex.: `flow-autosave-persist.ts`) + testar persistência | Injetar `fetchFn` |
| Script em `scripts/` | `*.test.ts` co-located | Importar helpers `.mjs`; mock `client`/`fs` injetados |
| Página com lógica crítica | `page.test.tsx` | Espelhar função pura OU assertar source — documentar sync manual |

## Gaps and Conventions for New Tests

**Follow these rules when adding tests:**
1. Use Vitest (`describe`/`it`/`expect`/`vi`) — não adicionar Jest.
2. Coloque o arquivo ao lado do módulo (`foo.ts` → `foo.test.ts`).
3. Mock `next/server` localmente; não introduza dependência de ambiente Next real.
4. Rotas protegidas devem continuar passando `guard-coverage.test.ts`.
5. Mensagens assertadas em português quando testam respostas de API de negócio (`"Não autenticado"`, `"Sem permissão"`).
6. Prefira testar SQL via string/params mockados em vez de banco real — não há test DB configurado.
7. Para hooks React complexos, extraia lógica testável para módulo sem `"use client"` (padrão `flow-autosave-persist.ts`).
8. Comente quando duplicar lógica de componente (`/** Espelha getActiveStep em page.tsx — atualizar se a lógica mudar. */`).

**Known gaps:**
- Sem testes de componentes React (render/interaction).
- Sem E2E.
- Sem coverage report em CI.
- Agentes OpenAI não têm testes de contrato de prompt — apenas conversores downstream.
- `scripts/migrate.test.ts` com falhas conhecidas — mocks de `ensureDefaultOrganization` incompletos.

---

*Testing analysis: 2026-06-16*
