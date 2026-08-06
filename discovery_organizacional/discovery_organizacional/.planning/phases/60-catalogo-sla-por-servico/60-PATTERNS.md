# Phase 60: Catálogo — SLA por serviço - Pattern Map

**Mapped:** 2026-07-31
**Files analyzed:** 18
**Analogs found:** 18 / 18

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `db/migrations/025_catalog_service_sla.sql` | migration | CRUD | `db/migrations/020_catalog_services.sql` + `024_campaigns_catalog_area_link.sql` | exact |
| `src/types/catalog.ts` | model | — | self (`CatalogService` + union types) | exact |
| `src/types/tokens.ts` | model | — | self (`TokensDemand`) | exact |
| `src/lib/catalog/sla.ts` | utility | transform | `src/lib/catalog/compose-service-document.ts` | role-match |
| `src/lib/catalog/sla.test.ts` | test | transform | `src/lib/catalog/compose-service-document.test.ts` | exact |
| `src/lib/catalog/compose-service-document.ts` | utility | transform | self | exact |
| `src/lib/catalog/compose-service-document.test.ts` | test | transform | self | exact |
| `src/lib/db/catalog-services-queries.ts` | model | CRUD | self (whitelist + `insertAudit`) | exact |
| `src/lib/db/catalog-services-queries.test.ts` | test | CRUD | self | exact |
| `src/lib/db/tokens-queries.ts` | model | CRUD | self (`createTokensDemand`) | exact |
| `src/lib/db/tokens-queries.test.ts` | test | CRUD | self | exact |
| `src/app/api/catalog/services/route.ts` | route | request-response | self | exact |
| `src/app/api/catalog/services/[id]/route.ts` | route | request-response | self | exact |
| `src/app/api/tokens/demands/route.ts` | route | request-response | self (`service_id` já mapeado) | exact |
| `src/components/catalog/catalog-services-tab.tsx` | component | request-response | self (dialog + table + `custo_tokens`) | exact |
| `src/app/tokens/page.tsx` | component | request-response | self (demands tab) | exact |
| `src/lib/supabase-queries.ts` | utility | request-response | self (`getCatalogServices` / `createTokensDemand`) | exact |
| `.cursor/docs/api/catalog.md` + handoff | config/docs | — | existing docs sections | role-match |

## Pattern Assignments

### `db/migrations/025_catalog_service_sla.sql` (migration, CRUD)

**Analog:** `db/migrations/020_catalog_services.sql` (schema + CHECK) + `024_campaigns_catalog_area_link.sql` (`ADD COLUMN IF NOT EXISTS`)

**Header / ADD COLUMN pattern** (`024` lines 1–7):
```sql
-- ============================================================
-- 024_campaigns_catalog_area_link.sql
-- Liga campaigns → catalog_areas; ...
-- ============================================================

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS catalog_area_id UUID REFERENCES catalog_areas(id) ON DELETE SET NULL;
```

**CHECK enum pattern** (`020` lines 17–24):
```sql
  complexidade            CHAR(1) NOT NULL DEFAULT 'M'
                          CHECK (complexidade IN ('P', 'M', 'G')),
  ...
  sla_text                TEXT,
```

**Copy for Phase 60:** header `025_catalog_service_sla.sql`; `ALTER TABLE catalog_services ADD COLUMN IF NOT EXISTS sla_valor/sla_unidade` + pair CHECK; `ALTER TABLE tokens_demands ADD COLUMN IF NOT EXISTS sla_* + sla_due_at`; COMMENT on nullable inheritance (Phase 63). No backfill.

---

### `src/types/catalog.ts` (model)

**Analog:** self — union + interface fields

**Union type pattern** (lines 41–43, 61):
```typescript
export type CatalogServiceComplexity = "P" | "M" | "G";
// ...
  sla_text: string | null;
```

**Copy:** add
```typescript
export type CatalogSlaUnidade =
  | "horas_corridas"
  | "dias_corridos"
  | "dias_uteis";
```
and on `CatalogService`: `sla_valor: number | null; sla_unidade: CatalogSlaUnidade | null;` (keep `sla_text`).

---

### `src/types/tokens.ts` (model)

**Analog:** self — `TokensDemand` (lines 23–37)

```typescript
export interface TokensDemand {
  id: string;
  organization_id: string;
  area_id: string;
  service_id: string | null;
  title: string;
  status: TokensDemandStatus;
  // ...
  service_nome?: string | null;
}
```

**Copy:** snapshot fields on `TokensDemand`: `sla_valor`, `sla_unidade`, `sla_text`, `sla_due_at` (all nullable). Do **not** change `TokensDemandStatus` FSM.

---

### `src/lib/catalog/sla.ts` (utility, transform) — NEW

**Analog:** `src/lib/catalog/compose-service-document.ts` (pure, no React/pool) + enum Set validation style from `catalog-services-queries.ts`

**Imports / pure module pattern** (`compose-service-document.ts` lines 1–27):
```typescript
import type { CatalogService } from "@/types/catalog";

export interface ComposeInput {
  // ...
  sla_text?: string | null;
}

export function composeServiceDocument(input: ComposeInput): ComposedDocument {
  const lines = [
    // ...
    `SLA: ${input.sla_text ?? ""}`,
  ];
```

**Enum Set pattern** (`catalog-services-queries.ts` lines 15–21, 85–92):
```typescript
const COMPLEXIDADES = new Set<CatalogServiceComplexity>(["P", "M", "G"]);

function normalizeComplexity(
  value: string | undefined | null
): CatalogServiceComplexity {
  const c = (value ?? "M").toUpperCase() as CatalogServiceComplexity;
  if (!COMPLEXIDADES.has(c)) {
    throw new Error("Complexidade inválida (use P, M ou G)");
  }
  return c;
}
```

**Exports to implement (from RESEARCH):** `computeSlaDueAt`, `isSlaOverdue`, `formatSla` / `labelUnidade`, `resolveEffectiveSla`. No I/O. Skip Sat/Sun for `dias_uteis` via local loop — no npm date libs.

---

### `src/lib/catalog/sla.test.ts` (test) — NEW

**Analog:** `src/lib/catalog/compose-service-document.test.ts`

**Test structure** (lines 1–31):
```typescript
import { describe, expect, it } from "vitest";
import { composeServiceDocument } from "./compose-service-document";

describe("composeServiceDocument", () => {
  it("produz texto estável e hash determinístico", () => {
    const a = composeServiceDocument({ /* ... */ });
    expect(a.text).toContain("Serviço: Fechamento fiscal");
  });
});
```

**Copy:** Vitest `describe`/`it` without pool mocks; fixed `Date` instants; cases: overdue true/false, status `concluida`/`cancelada` never overdue, `dias_uteis` Fri+1 → Mon, `resolveEffectiveSla` inherits when child null.

---

### `src/lib/catalog/compose-service-document.ts` (utility, transform)

**Analog:** self

**Core** (lines 27–42, 45–61): extend `ComposeInput` with optional typed SLA; change line `SLA: ${input.sla_text ?? ""}` to formatted tipado + notes (e.g. via `formatSla`); pass `sla_valor`/`sla_unidade` from `composeFromCatalogService`.

---

### `src/lib/db/catalog-services-queries.ts` (model, CRUD)

**Analog:** self

**Whitelist** (lines 23–38):
```typescript
const ALLOWED_UPDATE_COLUMNS = new Set([
  // ...
  "sla_text",
  "ativo",
]);
```
**Add:** `"sla_valor"`, `"sla_unidade"` (`sla_text` already present).

**Create input + INSERT** (lines 48–65, 296–322): extend `CreateCatalogServiceInput`; add columns to INSERT list and values (after `sla_text` or beside).

**Audit (SLA-04 — no new event)** (lines 102–127, 427–434):
```typescript
async function insertAudit(params: {
  organizationId: string;
  serviceId: string;
  actorUserId?: string | null;
  action: CatalogServiceAuditAction;
  before: unknown;
  after: unknown;
}): Promise<void> {
  await pool.query(
    `INSERT INTO catalog_service_audit
       (organization_id, service_id, actor_user_id, action, before_json, after_json)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`,
    [/* ... */]
  );
}
// update already:
await insertAudit({ action: "update", before: existing, after });
```

**Validation:** normalize SLA pair (both null OR valor>0 + unidade in Set); throw PT errors like complexity (`"Complexidade inválida..."`).

---

### `src/lib/db/catalog-services-queries.test.ts` (test, CRUD)

**Analog:** self

**Mock setup** (lines 1–27):
```typescript
vi.mock("./pool", () => ({ pool: { query: vi.fn() } }));
vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-test-uuid"),
}));
vi.mock("@/lib/tokens/feature", () => ({
  isTokensModuleEnabled: vi.fn(() => false),
}));
vi.mock("@/lib/catalog/sync-service-search-index", () => ({
  syncServiceSearchIndex: vi.fn(async () => undefined),
}));
```

**Copy:** assert INSERT/UPDATE params include `sla_valor`/`sla_unidade`; audit `after` JSON contains sla_*; reject incomplete pair.

---

### `src/lib/db/tokens-queries.ts` (model, CRUD)

**Analog:** self — `createTokensDemand` (lines 189–222)

```typescript
export async function createTokensDemand(
  input: {
    area_id: string;
    title: string;
    competencia: string;
    custo_tokens: number;
    service_id?: string | null;
  },
  opts: { actorUserId?: string | null; orgId?: string } = {}
): Promise<TokensDemand> {
  // ...
  const { rows } = await pool.query<TokensDemand>(
    `INSERT INTO tokens_demands
       (organization_id, area_id, service_id, title, status, competencia, custo_tokens, created_by)
     VALUES ($1,$2,$3,$4,'criada',$5,$6,$7)
     RETURNING *`,
    [/* ... */]
  );
  return rows[0];
}
```

**Copy:** after INSERT (or same INSERT), if `service_id`: `getCatalogService` → `resolveEffectiveSla` → `computeSlaDueAt(created_at, ...)` → UPDATE/SET snapshot columns. **Do not** touch `transitionTokensDemand` (lines 242–264 — FSM + ledger only).

**Anti-pattern:** never gate transitions on SLA.

---

### `src/lib/db/tokens-queries.test.ts` (test, CRUD)

**Analog:** self (lines 1–55)

```typescript
it("criar demanda não escreve no ledger", async () => {
  mockedQuery.mockResolvedValueOnce({ rows: [demandRow], rowCount: 1 } as never);
  await createTokensDemand({ /* ... */ });
  expect(sql).toContain("INSERT INTO tokens_demands");
  expect(sql).not.toContain("tokens_ledger");
});
```

**Copy:** new case with `service_id` + mocked `getCatalogService` / pool sequence asserting snapshot UPDATE; assert `transitionTokensDemand` tests unchanged (no SLA).

---

### `src/app/api/catalog/services/route.ts` + `[id]/route.ts` (route, request-response)

**Analog:** self

**Auth + body map POST** (`route.ts` lines 43–71):
```typescript
const auth = await requireAuth(req, { roles: ["admin", "analista"] });
const body = await req.json().catch(() => null);
// ...
const data = await createCatalogService(
  {
    // ...
    sla_text: body.sla_text,
    // ADD: sla_valor: body.sla_valor, sla_unidade: body.sla_unidade,
  },
  { actorUserId: auth.userId }
);
```

**PATCH** (`[id]/route.ts` lines 45–66): same explicit body mapping — whitelist alone is not enough; route must pass fields.

**Error handling** (lines 74–85): 400 when message includes `obrigatório` / `inválid` / `Área` / `Complexidade` — extend keyword list for `"SLA"` if new throws use that word.

**Runtime:** keep `export const runtime = "nodejs"` + `dynamic = "force-dynamic"`.

---

### `src/app/api/tokens/demands/route.ts` (route, request-response)

**Analog:** self — already forwards `service_id` (lines 63–70):
```typescript
const data = await createTokensDemand(
  {
    title: body.title,
    area_id: body.area_id,
    competencia: body.competencia,
    custo_tokens: Number(body.custo_tokens ?? 0),
    service_id: body.service_id ?? null,
  },
  { actorUserId: auth.userId }
);
```

**Copy:** no contract change required for snapshot (logic in queries). Keep `assertTokensModuleEnabled` + `requireAuth`. Response will include new columns via `RETURNING *` / SELECT *.

---

### `src/components/catalog/catalog-services-tab.tsx` (component, request-response)

**Analog:** self — form state, `handleSave`, table, tokens-gated `custo_tokens`

**Form validation + payload** (lines 162–196):
```typescript
async function handleSave() {
  if (!formNome.trim()) {
    setFormError("Nome é obrigatório");
    return;
  }
  // ...
  const payload = {
    nome: formNome.trim(),
    // ...
    ...(tokensOn ? { custo_tokens: /* ... */ } : {}),
  };
```

**Number + Label field** (lines 453–465) — template for SLA valor:
```tsx
{tokensOn ? (
  <div className="space-y-1.5">
    <Label htmlFor="svc-custo">Custo em tokens</Label>
    <Input id="svc-custo" type="number" min={0} value={formCusto} /* ... */ />
  </div>
) : null}
```

**Native select style** (see tokens page / existing filters): `className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"`.

**Table columns** (lines 308–312): insert **SLA** between **Cx** and **Status**.

**UI-SPEC placement:** SLA block **after** custo tokens (or entregável if Tokens OFF); use `grid grid-cols-2 gap-3` for valor+unidade; `space-y-2` for new SLA stack; client validate pair incomplete before API (copy from UI-SPEC). SLA is **not** Tokens-gated.

**Buttons:** prefer UI-SPEC labels (`Salvar serviço` / `Descartar alterações`) when touching footer; existing uses `"Salvar"` / `"Cancelar"`.

---

### `src/app/tokens/page.tsx` (component, request-response)

**Analog:** self — demands create grid + row meta

**Create without service_id today** (lines 139–146, 297–334):
```typescript
await createTokensDemand({
  title: demandTitle,
  area_id: demandAreaId,
  competencia,
  custo_tokens: Number(demandCusto) || 0,
});
```

**Select area pattern** (lines 308–320) — clone for Serviço:
```tsx
<select
  value={demandAreaId}
  onChange={(e) => setDemandAreaId(e.target.value)}
  className="h-9 w-full rounded-md border border-white/10 bg-foursys-surface px-3 text-sm"
>
```

**Demand row meta** (lines 337–346):
```tsx
<p className="text-xs text-foursys-text-muted">
  {d.area_name} · {d.status} · {d.custo_tokens} tokens
</p>
```

**Badge pattern** (`src/components/ui/badge.tsx` variant `destructive` lines 15–16):
```tsx
import { Badge } from "@/components/ui/badge";
// ...
{d.sla_due_at && isSlaOverdue({ dueAt: d.sla_due_at, status: d.status }) ? (
  <Badge variant="destructive">SLA estourado</Badge>
) : d.sla_valor && d.sla_unidade ? (
  <span className="text-foursys-text-muted text-xs">
    SLA {formatSla(d.sla_valor, d.sla_unidade)}
  </span>
) : null}
```

**Data load:** also `getCatalogServices({ area_id: demandAreaId, ativo: true })` (client already has helper). Filter options when area changes. Pass `service_id` in `createTokensDemand`.

---

### `src/lib/supabase-queries.ts` (utility, request-response)

**Analog:** self

**Services client** (lines 252–265) — reuse for Tokens service select:
```typescript
export async function getCatalogServices(
  filters: CatalogServiceListFilters = {}
): Promise<CatalogService[]> {
  // area_id, ativo, ...
}
```

**createTokensDemand** (lines 351–361) — already accepts `service_id`; types widen via `TokensDemand` / `Partial<CatalogService>` once types updated. Prefer explicit payload fields for `sla_*` on create/update catalog if not relying solely on `Partial`.

---

### Docs (`.cursor/docs/api/catalog.md`, handoff)

**Analog:** existing `.cursor/docs/api/catalog.md` Serviços section + `agent-catalog-tickets-handoff.md` § SLA gap.

**Copy:** document `sla_valor`/`sla_unidade`/`sla_text` on POST/PATCH; snapshot on demand create; note informative overdue (no FSM). product-context rule: update docs when API contracts change.

---

## Shared Patterns

### Authentication / RBAC
**Source:** `src/app/api/catalog/services/route.ts` lines 16, 45; `src/app/api/tokens/demands/route.ts` lines 37–38, 54–55  
**Apply to:** all catalog + tokens route changes
```typescript
await requireAuth(req, { roles: ["admin", "analista"] });
// tokens additionally:
assertTokensModuleEnabled();
```

### Error handling (API)
**Source:** `src/app/api/catalog/services/route.ts` lines 74–85; `tokens/demands/route.ts` `handleError`  
**Apply to:** catalog POST/PATCH; tokens POST unchanged shape
```typescript
if (e instanceof AuthError) {
  return NextResponse.json({ error: e.message }, { status: e.status });
}
const message = e instanceof Error ? e.message : String(e);
if (message.includes("obrigatório") || message.includes("inválid") /* ... */) {
  return NextResponse.json({ error: message }, { status: 400 });
}
```

### Audit (generic update)
**Source:** `src/lib/db/catalog-services-queries.ts` `insertAudit` + `updateCatalogService`  
**Apply to:** SLA field changes only via existing update path — **no** `sla_changed` action

### Whitelist PATCH
**Source:** `ALLOWED_UPDATE_COLUMNS` in `catalog-services-queries.ts`  
**Apply to:** must add `sla_valor`, `sla_unidade` or UI writes are silently dropped

### Pure domain helpers
**Source:** `src/lib/catalog/compose-service-document.ts`, `src/lib/completeness.ts`  
**Apply to:** `sla.ts` — no `pool`, no React; unit-tested with Vitest

### Feature gate Tokens
**Source:** `isTokensModuleEnabled` / page `useTokensModuleEnabled`  
**Apply to:** overdue badge + demand UI only when Tokens ON; catalog SLA form always-on

### Client data access
**Source:** `@/lib/supabase-queries` from `"use client"` pages  
**Apply to:** never import `pool` in `catalog-services-tab` / `tokens/page`

### UI primitives
**Source:** `Badge` destructive, native `select` h-9, `Input`/`Label`/`Dialog`, `toast` sonner  
**Apply to:** S1–S3 per UI-SPEC; no new shadcn installs

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| — | — | — | All Phase 60 files map to brownfield analogs; `sla.ts` is new but follows existing `src/lib/catalog/*` pure-module pattern |

## Metadata

**Analog search scope:** `db/migrations/`, `src/types/`, `src/lib/catalog/`, `src/lib/db/`, `src/app/api/catalog/services/`, `src/app/api/tokens/demands/`, `src/components/catalog/`, `src/app/tokens/`, `src/lib/supabase-queries.ts`, `src/components/ui/badge.tsx`, `.cursor/docs/`  
**Files scanned:** ~25  
**Pattern extraction date:** 2026-07-31
