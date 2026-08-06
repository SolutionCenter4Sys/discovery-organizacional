# Phase 59: Catálogo — Palavras-chave - Research

**Researched:** 2026-07-30
**Domain:** Internal product rename (UI label + docs vocabulary) over an existing, working CRUD/classify/embeddings pipeline. No new libraries, no schema change.
**Confidence:** HIGH

## Summary

This phase is a pure product-vocabulary rename with an explicit non-goal of touching SQL or the classify pipeline. The codebase already isolates the one place where the term "Gatilhos" is user-visible in the catalog domain: the `<Label>` text in `catalog-services-tab.tsx` and the composed-document line in `compose-service-document.ts`. Everything else that uses the identifier `frases_gatilho` is either (a) the SQL column name (locked by D-01), (b) internal TypeScript field names that mirror the SQL column (project convention: "Tipos TypeScript espelham colunas SQL"), or (c) the JSON wire field name already documented as a stable contract for the external agent handoff (`.cursor/docs/integrations/agent-catalog-tickets-handoff.md`).

**Primary recommendation:** Label-only rename. Change the two human-facing strings ("Frases gatilho" → "Palavras-chave" in the UI `<Label>`, and `Gatilhos:` → `Palavras-chave:` in the composed search/embedding document) and add one clarifying vocabulary line to the agent handoff doc. Do **not** rename the JSON field `frases_gatilho` and do **not** add a JSON alias — the handoff doc already tells external agent implementers to read/write `frases_gatilho`, so renaming or aliasing the wire field is the highest-breakage option available and buys nothing that KEY-01/KEY-02 require (both requirements are UI/vocabulary-scoped, not API-shape-scoped).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| UI label "Palavras-chave" (textarea) | Frontend (Client Component) | — | `catalog-services-tab.tsx` is `"use client"`; label is local JSX string, no API shape involved |
| Composed search/embedding document label | API / Backend (pure lib) | Database / Storage | `compose-service-document.ts` runs server-side inside the CRUD write path (`catalog-services-queries.ts` → `syncServiceSearchIndex`); its output is persisted to `search_text`/`content_hash`/`catalog_service_embeddings` |
| Product/API vocabulary docs | Documentation | — | `.cursor/docs/integrations/agent-catalog-tickets-handoff.md`, `.cursor/docs/api/catalog.md` — no runtime code, but is the contract external agent builders read |
| Classify/hybrid retrieval (FTS + pgvector) | Database / Storage | API / Backend | `catalog-retrieval-queries.ts` queries `s.frases_gatilho` (SQL column) directly — untouched per D-01/D-03 |
| JSON wire contract (`POST`/`PATCH /api/catalog/services`) | API / Backend | — | `src/app/api/catalog/services/**/route.ts` passthrough `frases_gatilho` — untouched (lowest-breakage choice, see Summary) |

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| KEY-01 | Analista vê e edita o campo como **palavras-chave** (não "frases de gatilho") na UI do catálogo | Single-line label change in `catalog-services-tab.tsx` (`<Label htmlFor="svc-gat">`); no other catalog UI surface renders this field today (confirmed via repo-wide search — see File Touchpoints) |
| KEY-02 | Classify/`search_text`/embeddings continuam usando o mesmo array persistido (`frases_gatilho` no SQL) sem migration de rename nem normalização extra | Verified: SQL column, TS types, DB queries, retrieval SQL, and API JSON field all keep the name `frases_gatilho`; only the human-readable label inside the composed document text changes (see "Content-hash / reindex impact" below) |

## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Coluna SQL permanece `frases_gatilho`. Sem migration de rename. Sem dual-read / alias de coluna.
- **D-02:** Rename é de produto: labels UI, payloads de API tipados/docs (ex. campo exposto como `palavras_chave` no JSON **ou** manter chave JSON `frases_gatilho` com label "Palavras-chave" — planner escolhe o menor breakage; preferência do usuário: **só UX/API de produto**, não schema).
- **D-03:** Keywords entram no `search_text` / `content_hash` pelo **mesmo pipeline** de hoje (`compose-service-document` + sync). Sem normalização extra (lowercase/acentos/dedupe) nesta fase.
- **D-04:** Sem limite rígido (nem soft) de keywords por serviço.
- **D-05:** Valores legados: manter como estão — só muda o label; sem split/normalização automática.

### Claude's Discretion
- Texto do label no compose (`Gatilhos:` → `Palavras-chave:`) e se o rename no JSON client usa alias ou só label na UI — escolher o caminho com menor risco de quebrar o handoff do agente / `supabase-queries`.
- **Resolution (this research):** label-only, no JSON alias. See Summary + "API field rename vs label-only" below.

### Deferred Ideas (OUT OF SCOPE)
- Normalização (lowercase, strip acentos, dedupe) — fora desta fase.
- Rename coluna SQL `palavras_chave` — rejeitado.
- Limite de keywords — rejeitado.

## Project Constraints (from .cursor/rules/)

- **`database-stack.mdc`:** Never suggest Supabase SDK; new queries go in `src/lib/db/queries.ts`/domain query files using `pool.query(...)`. Not triggered by this phase (no new queries), but confirms `catalog-services-queries.ts`/`catalog-retrieval-queries.ts` are the only authorized places to touch `frases_gatilho` SQL access.
- **`product-context.mdc`:** "Ao alterar exports públicos, rotas ou contratos de API, atualize o doc correspondente em `.cursor/docs/`." — Since this phase's recommended path does **not** change the API contract (JSON field stays `frases_gatilho`), the only doc obligation is the vocabulary clarification in the agent handoff doc (ROADMAP success criterion #4), not a contract-change doc rewrite.
- **CONVENTIONS.md — "Tipos TypeScript espelham colunas SQL":** confirms `CatalogService.frases_gatilho` in `src/types/catalog.ts` must stay as-is while D-01 holds.
- **`no-inline-imports` / `typescript-exhaustive-switch` workspace rules:** not applicable — this phase adds no new imports or discriminated-union switches.

## File Touchpoints

### Must change (label-only rename)

| File | Line(s) | What | Change |
|------|---------|------|--------|
| `src/components/catalog/catalog-services-tab.tsx` | 468 | Visible `<Label>` text | `"Frases gatilho (uma por linha)"` → `"Palavras-chave (uma por linha)"` |
| `src/lib/catalog/compose-service-document.ts` | 37 | Composed document line (feeds `search_text` + embedding input) | `` `Gatilhos: ${...}` `` → `` `Palavras-chave: ${...}` `` |
| `src/lib/catalog/compose-service-document.test.ts` | 29 | Assertion on composed text | `expect(a.text).toContain("Gatilhos: fechamento \| fiscal")` → `"Palavras-chave: fechamento \| fiscal"` |
| `.cursor/docs/integrations/agent-catalog-tickets-handoff.md` | §7 (CatalogService summary) and §14 (checklist) | Mentions `frases_gatilho` as the array field | Add one clarifying phrase, e.g. "`frases_gatilho` (exibido na UI como **Palavras-chave**)" — keeps the wire name authoritative, satisfies ROADMAP criterion #4 ("Docs/handoff alinhados ao vocabulário") without implying a field rename |

### Discretionary / optional (no functional impact, low risk either way)

| File | Line(s) | Note |
|------|---------|------|
| `src/components/catalog/catalog-services-tab.tsx` | 66, 124, 141, 185 | Internal state var `formGatilhos` / `setFormGatilhos` — purely local identifier, not user-facing, not a contract. Renaming to `formPalavrasChave` is cosmetic; **recommend leaving as-is** to minimize diff surface per the phase's "menor breakage" preference (D-02). |
| `src/components/catalog/catalog-services-tab.tsx` | 468, 471 | DOM `id="svc-gat"` — only used for the `<Label htmlFor>`/`<textarea id>` pairing inside the same component; no external selector depends on it (confirmed: no Playwright e2e test references `svc-gat`). Safe to leave unchanged. |
| `.cursor/docs/api/catalog.md` | "Serviços" section | This doc does not enumerate individual `CatalogService` fields today (only method/notes table) — no `frases_gatilho` mention exists here, so no edit is required for KEY-01/KEY-02. |

### Must NOT change (locked by D-01/D-03, or out-of-domain)

| File | Reason |
|------|--------|
| `db/migrations/020_catalog_services.sql`, `supabase/migrations/020_catalog_services.sql` | Column `frases_gatilho` and index `idx_catalog_services_gatilhos` — D-01 forbids any migration/rename |
| `src/types/catalog.ts:57` (`frases_gatilho: string[]`) | TS type mirrors SQL column per project convention; renaming here without a JSON alias would break every consumer's type checking against the real API response |
| `src/lib/db/catalog-services-queries.ts` (`ALLOWED_UPDATE_COLUMNS`, `CreateCatalogServiceInput`/`UpdateCatalogServiceInput`, insert/update SQL, `normalizeStringArray`) | All operate on the real column name; D-01 + D-03 |
| `src/lib/db/catalog-retrieval-queries.ts:77` (`unnest(s.frases_gatilho)`) | Classify/hybrid retrieval SQL — D-03 locks "mesmo pipeline" |
| `src/app/api/catalog/services/route.ts:61`, `src/app/api/catalog/services/[id]/route.ts:56` | JSON passthrough `frases_gatilho: body.frases_gatilho` — this is the wire contract the agent handoff doc documents; renaming/aliasing here is the highest-breakage option (see recommendation) |
| `src/lib/catalog/embed-service.ts` | No "gatilho" string present (verified) — untouched by this phase regardless |
| `src/lib/catalog/catalog-flow.e2e.test.ts`, `src/lib/catalog/sync-service-search-index.test.ts`, `src/lib/db/catalog-services-queries.test.ts` | Use `frases_gatilho: [...]` only as **data**, not as a label assertion — no string in these files reads "Gatilhos" as UI text, so no edit needed. Re-run as regression, do not modify. |
| `.planning/research/**`, `.planning/milestones/**` | Historical planning artifacts (pre-decision research/roadmaps referencing `frases_gatilho`) — not live product docs, do not edit |

### Out-of-domain "gatilho" usages (different business concept — do NOT touch)

The term "gatilho" also appears extensively in the **AS-IS flowchart/discovery domain** (process trigger event, i.e. "what starts the process"), which is a completely unrelated concept to catalog keywords:

- `src/components/processes/flowchart/coherent-landing.tsx` (label "Gatilhos", placeholder "Nenhum gatilho registrado")
- `src/components/processes/flowchart/consolidated-input-editor.tsx` (same "Gatilhos" section)
- `src/components/processes/flowchart/ai-assistant-panel.tsx`, `insufficient-state.tsx`
- `src/lib/agents/coherence-validator.ts`, `exception-reviewer.ts`, `import-consolidator.ts`, `input-validator.ts`, `mermaid-generator.ts`
- `src/lib/detect-flowchart-format.ts`, `src/lib/pdf-extract.ts`, `src/lib/flowchart/transcript-flow/*`
- `src/lib/flowchart/merge-field-patch.test.ts`, `src/lib/import/extract-flow-metadata.test.ts`, `src/lib/import/extractors/vision-schema.test.ts`
- `src/app/api/processes/[id]/flowchart/export/route.ts` ("## Gatilhos" markdown heading in export)
- `src/app/api/processes/[id]/flowchart/fields/route.ts`
- `src/lib/questions.ts` ("Processo sem gatilho condicional")

**These are a different product feature** ("process trigger" in discovery/flowchart, tracked via `ConsolidatedInput.triggers`) and are explicitly out of this phase's boundary. CONTEXT.md's domain statement only covers the catalog-services keyword field. Renaming any of the above would violate phase scope and risk regressing the flowchart pipeline — flag this explicitly to the executor so grep-and-replace tooling is never run globally on "gatilho".

## Recommendation: API field rename vs label-only UI

**Decision: label-only UI + compose-document label change. No JSON field rename. No JSON alias.**

| Option | Breakage | Notes |
|--------|----------|-------|
| **(A) Label-only (recommended)** | None | Zero change to `CatalogService` TS type, zero change to `POST`/`PATCH` request/response bodies, zero change to `src/lib/supabase-queries.ts` client wrapper. External agents following `.cursor/docs/integrations/agent-catalog-tickets-handoff.md` (§7: "`frases_gatilho`, `perguntas_qualificacao`: arrays string") keep working unmodified. |
| (B) JSON field rename to `palavras_chave` | High | Breaks every existing client read/write of `.frases_gatilho` (UI form, tests, and — critically — any already-integrated external agent that hardcodes the field name per the handoff doc). Requires either a breaking version bump or a transition period, neither of which KEY-01/KEY-02 ask for. |
| (C) JSON alias (`palavras_chave` returned/accepted alongside `frases_gatilho`) | Medium | Adds a translation layer in `catalog-services-queries.ts`/route handlers that must be kept in sync forever (or explicitly deprecated later); increases surface area and test burden for a value the requirements don't need (KEY-01 is UI-only; KEY-02 explicitly says "mesmo array persistido... sem migration de rename"). CONTEXT.md D-01 already forbids alias **at the column level**; extending "no alias" reasoning to the JSON layer is consistent with the user's stated preference "só UX/API de produto" (meaning: product-facing labels/docs, not a literal API field swap). |

Option A is the only one that fully satisfies "prefer lowest breakage for agent handoff" — it is the direct, evidence-backed reading of the handoff doc, which treats `frases_gatilho` as a documented stable contract field name today.

## Content-hash / reindex impact (KEY-02)

**Question:** Does changing `Gatilhos:` → `Palavras-chave:` in `compose-service-document.ts` require reindexing embeddings (does `content_hash` change)?

**Answer: Yes for `content_hash` — but it self-heals via the existing sync-on-write pipeline, with no new code or manual reindex step required.**

Mechanics (from `sync-service-search-index.ts` + `catalog-services-queries.ts`, both unchanged by this phase):
1. `composeServiceDocument()` joins the label into the hashed string (`` `Gatilhos: ${keywords.join(" | ")}` ``). Changing the label literal changes the composed `text` for **every** active service, which changes `hash = sha256(text)` for every service — even ones whose keyword values never changed.
2. `syncServiceSearchIndex()` is only invoked from `createCatalogService`, `updateCatalogService`, and `softDeleteCatalogService` (verified — no cron/batch job calls it; `scripts/catalog-backfill.mjs` is unrelated, it backfills `catalog_systems` from flowchart JSON, not embeddings).
3. Inside `syncServiceSearchIndex`, the guard `if (service.content_hash === doc.hash && service.search_text === doc.text) return;` will be **false** for every existing row the first time it's touched after this deploy (because the stored hash reflects the old "Gatilhos:" label), so the function proceeds to `UPDATE ... SET search_text, content_hash` and `upsertServiceEmbedding(...)` exactly as it already does for any other content edit. This is the same code path already covered by `compose-service-document.test.ts` and `sync-service-search-index.test.ts` — no new pipeline logic, satisfying D-03.
4. **Rows that are never edited again after deploy will keep their old `search_text`/embedding containing "Gatilhos:"** until the next `PATCH`/`POST`/soft-delete touches them. This is a lazy, eventually-consistent refresh, not a bug: the classify pipeline does not depend on this literal label word for matching (lexical matching in `catalog-retrieval-queries.ts` reads the raw `frases_gatilho` array column via `unnest(...) ILIKE`, independent of the compose label; semantic matching is robust to a synonymous connector phrase). ROADMAP success criterion #3 ("Classify continua batendo nos mesmos serviços após o rename") is satisfied regardless of when each row's embedding refreshes.

**Recommended handling:** Do nothing extra. Do **not** build a mass backfill script/migration for this — that would contradict D-04/D-05's "zero data churn" spirit and CONTEXT.md's explicit framing of this as a "quick win" with no data migration. If the team later wants every row's search index to display the new label immediately (cosmetic only — not required for correctness), the safe zero-new-code option is a one-off admin action of opening and re-saving each active service via the existing edit dialog (or a throwaway script that calls `updateCatalogService(id, {})` for all active rows to force a `syncServiceSearchIndex` pass) — call this out as optional, not a phase deliverable.

## Runtime State Inventory

> Included because this is framed as a "rename" phase. All categories checked explicitly.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `catalog_services.frases_gatilho` (SQL column), `catalog_services.search_text`/`content_hash`, `catalog_service_embeddings` rows — all keyed by `service_id`, none keyed by the string "gatilho"/"frases_gatilho" itself | None — no rename of any key/column/collection name; `content_hash`/embedding values will self-heal lazily on next write (see above) |
| Live service config | None found — no n8n/Datadog/Miro config references this field name | None |
| OS-registered state | None — not applicable to this app-level product rename | None |
| Secrets/env vars | None — no env var name references "gatilho"/"frases_gatilho" | None |
| Build artifacts / installed packages | None — no package or generated artifact carries this name | None |

**Conclusion:** No runtime state migration of any kind is required. This confirms the phase can ship as a pure code + docs commit.

## Don't Hand-Roll

Not applicable — this phase introduces no new subsystem, library need, or algorithm. It only edits two string literals, one test assertion, and one doc paragraph.

## Common Pitfalls

### Pitfall 1: Renaming the JSON field "for consistency" while editing the label
**What goes wrong:** A well-intentioned executor sees `frases_gatilho` in the API route and "fixes" it to `palavras_chave` alongside the label change, since both live in the same component/file neighborhood.
**Why it happens:** The rename feels incomplete if the wire field still says "frases_gatilho" after the UI says "Palavras-chave".
**How to avoid:** Point to D-01 (no column alias) and the handoff doc's documented contract (§7, §14) — the JSON field name is a public-ish contract for external agent integration, not just internal plumbing. Keep it as `frases_gatilho`.
**Warning signs:** Diff touches `src/types/catalog.ts`, `catalog-services-queries.ts` `ALLOWED_UPDATE_COLUMNS`, or either `route.ts` file — any of these appearing in the diff is a scope violation for this phase.

### Pitfall 2: Global find-and-replace on "gatilho"
**What goes wrong:** A naive `grep -ril gatilho | xargs sed` (or IDE "rename symbol") sweeps up the unrelated flowchart "process trigger" feature (`ConsolidatedInput.triggers`, `coherent-landing.tsx`, `mermaid-generator.ts`, etc.), silently breaking or confusing an entirely different, already-shipped feature.
**Why it happens:** Both domains use the Portuguese word "gatilho"/"Gatilhos" for genuinely different concepts (catalog keyword vs. process-start event).
**How to avoid:** Scope every edit to the exact 4 files listed under "Must change" above; never run a repo-wide rename tool on the string "gatilho".
**Warning signs:** Diff touches anything under `src/components/processes/flowchart/`, `src/lib/agents/`, or `src/lib/flowchart/`.

### Pitfall 3: Assuming the label change requires a backfill/migration task
**What goes wrong:** Treating the `content_hash` change (see above) as something that needs an explicit reindex migration step in the plan, inflating the phase beyond its "quick win" framing.
**Why it happens:** "content_hash changes for every row" sounds like it needs active remediation.
**How to avoid:** The existing sync-on-write pipeline already handles this lazily and correctly (same code path as any other edit); no new migration, script, or manual reindex is a **requirement** for KEY-01/KEY-02. See "Content-hash / reindex impact" section.
**Warning signs:** Plan includes a task titled something like "reindex all catalog embeddings" or "022_backfill_..._migration.sql" — that is not needed and would violate D-01/D-04/D-05's zero-churn intent.

## Test Plan for KEY-01 / KEY-02

### KEY-01 (UI shows "Palavras-chave")
1. **Unit (manual code inspection is sufficient — no component test harness exists for this file today):** confirm `src/components/catalog/catalog-services-tab.tsx` renders `"Palavras-chave (uma por linha)"` and no other string "Frases gatilho"/"Gatilhos" remains in that file.
2. **Manual/UAT (no Playwright coverage exists for `/catalog` Serviços tab — confirmed via `e2e/` search):** open `/catalog` → tab "Serviços" → "Novo serviço" (and "Editar" on an existing row) → verify the textarea label reads "Palavras-chave (uma por linha)" and existing values still populate/save correctly (unchanged `splitLines`/join behavior).

### KEY-02 (same persisted array, same pipeline, no migration)
1. **Automated (existing suite, must stay green unmodified except the one assertion below):**
   - `src/lib/catalog/compose-service-document.test.ts` — update the single string assertion (`"Gatilhos: ..."` → `"Palavras-chave: ..."`); keep the hash-determinism and hash-changes-on-content-change assertions as-is (they still pass — they don't hardcode a specific hash value).
   - `src/lib/catalog/sync-service-search-index.test.ts`, `src/lib/catalog/catalog-flow.e2e.test.ts`, `src/lib/db/catalog-services-queries.test.ts` — run unmodified; all use `frases_gatilho` only as data, not as an asserted label string.
2. **Automated (no code change, regression proof):** `npm run test:regression` (`scripts/test-regression.mjs`) must remain green — confirms nothing else in the suite asserts on the old label text or the old JSON field name.
3. **Manual API contract check:** `POST /api/catalog/services` and `PATCH /api/catalog/services/:id` still accept/return `frases_gatilho` (not `palavras_chave`) — verify via the existing route handlers' passthrough (no code change expected here; this is a negative-change verification).
4. **Manual classify smoke check:** exercise `catalog-flow.e2e.test.ts`'s classify scenario (or a manual `POST /api/catalog/classify` call in a dev environment with `OPENAI_API_KEY` set) against a service whose `frases_gatilho` values are unchanged — confirm it still resolves to `matched` as before, proving the rename didn't regress retrieval.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 3.2.4 (`vitest.config.ts`, `environment: "node"`, `pool: "forks"`, alias `@/*` → `./src/*`) |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run src/lib/catalog/compose-service-document.test.ts` |
| Full suite command | `npm test` (`vitest run`) — or `npm run test:regression` for the curated regression script |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| KEY-01 | UI label reads "Palavras-chave" | manual-only (no component test harness for this file) | — | N/A — no UI test infra for `catalog-services-tab.tsx` today |
| KEY-02 | Composed document uses new label; hash still deterministic | unit | `npx vitest run src/lib/catalog/compose-service-document.test.ts` | ✅ (update 1 assertion) |
| KEY-02 | SQL column, CRUD payload, and hybrid retrieval query untouched | unit/integration | `npx vitest run src/lib/db/catalog-services-queries.test.ts src/lib/catalog/sync-service-search-index.test.ts src/lib/catalog/catalog-flow.e2e.test.ts` | ✅ (run unmodified) |
| KEY-02 | No regression across the app | regression | `npm run test:regression` | ✅ |

### Sampling Rate
- **Per task commit:** `npx vitest run src/lib/catalog/compose-service-document.test.ts`
- **Per wave merge:** `npm test`
- **Phase gate:** `npm run test:regression` green before `/gsd-verify-work`

### Wave 0 Gaps
None — existing test infrastructure (Vitest suite for `compose-service-document`, `sync-service-search-index`, `catalog-services-queries`, `catalog-flow.e2e`) already covers everything this phase touches. Only one existing assertion string needs updating; no new test files are required to satisfy KEY-01/KEY-02 (KEY-01 has no automatable UI assertion surface today — flag this as an accepted manual/UAT gap, not a phase blocker).

## Environment Availability

Not applicable — this phase has no external tool/service/runtime dependency beyond what's already running (Node 20, PostgreSQL, Vitest, the existing OpenAI-mocked test suite). No new dependency is introduced.

## Security Domain

Not applicable in any meaningful way — this phase changes only display strings, one internal document-composition label, and doc prose. No new input validation, auth, or data-exposure surface is introduced or modified. `frases_gatilho` continues to flow through the existing `normalizeStringArray()` sanitation in `catalog-services-queries.ts` (trim + filter empty), unchanged.

## Out of Scope Reminders

- **No SQL migration.** Do not create a `db/migrations/0NN_*.sql` file renaming or aliasing the `frases_gatilho` column. D-01 is explicit and non-negotiable for this phase.
- **No classify/embedding pipeline changes.** `catalog-retrieval-queries.ts`, `embed-service.ts`, and the hybrid RRF fusion logic are untouched. D-03.
- **No normalization** (lowercase, accent-stripping, dedupe) of keyword values, old or new. D-03/D-05.
- **No keyword count limit**, soft or hard. D-04.
- **No data migration/backfill script** for legacy rows — see "Content-hash / reindex impact" for why this is safe to skip. D-05 + Deferred Ideas.
- **Do not touch the unrelated "gatilho" (process trigger) feature** in the flowchart/discovery domain — see "Out-of-domain 'gatilho' usages" table above. Different feature, different requirement, not in this phase's `CONTEXT.md` domain boundary.
- **No JSON field rename or alias** for `frases_gatilho` in `CatalogService`/API routes — see "Recommendation" section; this is the chosen minimal-breakage path, not an oversight.

## Sources

### Primary (HIGH confidence — direct codebase read, this session)
- `src/types/catalog.ts` — `CatalogService.frases_gatilho` field definition
- `src/lib/catalog/compose-service-document.ts` — composed document + `Gatilhos:` label (line 37)
- `src/lib/catalog/compose-service-document.test.ts` — existing label assertion (line 29)
- `src/lib/catalog/sync-service-search-index.ts` — sync-on-write mechanics, guard condition on `content_hash`/`search_text`
- `src/lib/db/catalog-services-queries.ts` — `ALLOWED_UPDATE_COLUMNS`, CRUD SQL, `syncServiceSearchIndex` call sites (create/update/soft-delete only)
- `src/lib/db/catalog-retrieval-queries.ts` — hybrid lexical+semantic SQL, direct `s.frases_gatilho` column read
- `src/components/catalog/catalog-services-tab.tsx` — UI `<Label>`/textarea (lines 66, 124, 141, 185, 468, 471–472)
- `src/app/api/catalog/services/route.ts`, `src/app/api/catalog/services/[id]/route.ts` — JSON passthrough
- `db/migrations/020_catalog_services.sql`, `supabase/migrations/020_catalog_services.sql` — column + index definition
- `.cursor/docs/integrations/agent-catalog-tickets-handoff.md` — documented external wire contract (§7, §14) — key evidence for the label-only recommendation
- `.cursor/docs/api/catalog.md` — confirmed no per-field documentation exists here today
- `scripts/catalog-backfill.mjs` — confirmed unrelated (systems backfill from flowchart JSON, not embeddings)
- Repo-wide `git grep` for `frases_gatilho|frases de gatilho|Gatilho` across `*.ts`, `*.tsx`, `*.md`, `*.sql` — full touchpoint inventory, including the out-of-domain flowchart "trigger" usages
- `.planning/phases/59-catalogo-palavras-chave/CONTEXT.md`, `999.5-DISCUSSION-LOG.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/PROJECT.md`, `.planning/config.json` — phase scope, locked decisions, success criteria, workflow config
- `vitest.config.ts`, `package.json` — test framework/version/scripts

### Secondary (MEDIUM confidence)
- None used — no external library/framework research was needed for this phase.

### Tertiary (LOW confidence)
- None.

## Metadata

**Confidence breakdown:**
- Standard stack: N/A — no new stack decisions in this phase
- Architecture: HIGH — verified directly against the running pipeline's source (compose → sync → embed → retrieve)
- Pitfalls: HIGH — derived from actual code structure (single sync-on-write call graph, real out-of-domain grep hits), not speculation

**Research date:** 2026-07-30
**Valid until:** Stable — this is a scoped internal rename with no external dependency; valid indefinitely unless the catalog schema/pipeline changes before this phase executes.
