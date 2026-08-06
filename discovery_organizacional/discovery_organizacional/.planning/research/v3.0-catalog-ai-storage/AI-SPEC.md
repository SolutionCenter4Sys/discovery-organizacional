# AI-SPEC — Catalog Services Storage (Orchestra v3.0)

> Research for AI-ready storage of **serviços de catálogo** that feeds chatbot classification + form UI from a single PostgreSQL source of truth.
>
> **System type:** Hybrid (RAG shortlist + Conversational/structured classification)
> **Model provider:** OpenAI (`gpt-4o` + `text-embedding-3-small`)
> **Framework choice:** **No orchestration framework** — `pg` + `pgvector` + OpenAI Node SDK already in repo
> **Date:** 2026-07-20

---

## 1. Goal (phase context)

Enable storage and retrieval of catalog services so a market-leading agent can:

1. Classify NL requests into catalog items (chatbot)
2. Serve the same catalog to form-based browse/fill
3. Stay in sync with human CRUD (human-first: catalog works with AI **off**)

Reuse existing `catalog_areas`, `catalog_systems`, `catalog_responsibles`, `processes`. New entity family: **catalog services** (TokenLab domain), N:N with systems and processes. Tokens/ledger module is feature-flagged and must not couple to catalog CRUD/AI retrieval.

---

## 2. Non-goals

- WhatsApp channel design
- Full Tokens/ledger/demands schema (only module boundary hooks)
- Multi-tenant row isolation beyond existing `ORG_ID` / `organization_id`
- Supabase SDK / external vector SaaS for MVP

---

## 3. Framework Quick Reference

### Stack choices (recommended)

| Layer | Choice | Version / notes |
|-------|--------|-----------------|
| Canonical store | PostgreSQL self-hosted (`pg` pool) | Existing `DATABASE_URL` |
| Vector index | **pgvector** extension | Install via `CREATE EXTENSION vector` |
| Node helper | `pgvector` npm (`pgvector/pg`) | Optional but recommended for `toSql` / `registerTypes` |
| Embeddings | OpenAI `text-embedding-3-small` | 1536 dims default; optional `dimensions: 512` later |
| Classifier / dialog | OpenAI `gpt-4o` via existing `getOpenAI()` / `callJsonAgent` | Already in `src/lib/agents/openai-client.ts` |
| Structured output | Zod (`zod` ^4.4.3 already in package.json) + `response_format: json_schema` or current `json_object` + Zod parse | Prefer schema-strict when bumping call sites |
| Lexical search | PostgreSQL `tsvector` (portuguese) + `pg_trgm` | Built-in; no Elastic for MVP |
| Orchestration framework | **None** (LangChain / LlamaIndex / Agents SDK deferred) | Catalog size is org-scoped hundreds–low thousands; over-abstraction hurts |

**Why not LlamaIndex / LangChain / OpenAI Agents SDK for MVP**

- Orchestra is TypeScript + Route Handlers + `pool.query` — Python RAG frameworks add a second runtime.
- LlamaIndex TS exists but pulls ingestion abstractions Orchestra does not need (services are structured rows, not PDFs).
- OpenAI Agents SDK adds handoffs/tracing overhead before the dual-channel catalog contract is stable.
- Anti-pattern from GSD matrix: “Using LangChain for simple chatbots — Direct SDK call is less code.” Classification-over-shortlist is the same class of problem.

**When to reconsider a framework:** multi-step demand-creation motor with durable state, tool governance admin product, or catalog > ~50k active services needing dedicated retrieval ops.

### Installation

```bash
# DB (ops / migration)
# CREATE EXTENSION IF NOT EXISTS vector;
# CREATE EXTENSION IF NOT EXISTS pg_trgm;

npm install pgvector
# openai + zod + pg already present
```

### Key imports

```typescript
import OpenAI from "openai";
import pgvector from "pgvector/pg";
import { z } from "zod";
import { getOpenAI, AGENT_MODEL } from "@/lib/agents/openai-client";
import { pool } from "@/lib/db/pool";
```

### Minimal entry point (Hybrid retrieval → classify)

```typescript
import pgvector from "pgvector/pg";
import { getOpenAI, AGENT_MODEL } from "@/lib/agents/openai-client";
import { pool } from "@/lib/db/pool";
import { z } from "zod";

const MatchSchema = z.object({
  service_id: z.string().uuid().nullable(),
  confidence: z.enum(["high", "medium", "low", "none"]),
  needs_clarification: z.boolean(),
  clarification_question: z.string().nullable(),
  rationale: z.string(),
});

/** Hybrid: embed query → vector + trigram shortlist → gpt-4o structured pick */
export async function classifyCatalogRequest(input: {
  organizationId: string;
  utterance: string;
  areaId?: string;
  limit?: number;
}) {
  const openai = getOpenAI();
  const emb = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: input.utterance.replace(/\n/g, " "),
    encoding_format: "float",
  });
  const queryVec = pgvector.toSql(emb.data[0].embedding);
  const k = input.limit ?? 8;

  const { rows: candidates } = await pool.query(
    `
    WITH lexical AS (
      SELECT s.id,
             ts_rank_cd(s.search_tsv, plainto_tsquery('portuguese', $2)) AS lex_score
      FROM catalog_services s
      WHERE s.organization_id = $1
        AND s.ativo = true
        AND ($3::uuid IS NULL OR s.area_id = $3)
        AND s.search_tsv @@ plainto_tsquery('portuguese', $2)
      ORDER BY lex_score DESC
      LIMIT 20
    ),
    semantic AS (
      SELECT e.service_id AS id,
             1 - (e.embedding <=> $4::vector) AS sem_score
      FROM catalog_service_embeddings e
      JOIN catalog_services s ON s.id = e.service_id
      WHERE e.organization_id = $1
        AND s.ativo = true
        AND ($3::uuid IS NULL OR s.area_id = $3)
        AND e.chunk_kind = 'primary'
      ORDER BY e.embedding <=> $4::vector
      LIMIT 20
    ),
    fused AS (
      SELECT COALESCE(l.id, sem.id) AS id,
             COALESCE(l.lex_score, 0) * 0.4 + COALESCE(sem.sem_score, 0) * 0.6 AS score
      FROM lexical l
      FULL OUTER JOIN semantic sem ON sem.id = l.id
    )
    SELECT s.id, s.nome, s.tipo_servico, s.descricao, s.frases_gatilho,
           s.perguntas_qualificacao, f.score
    FROM fused f
    JOIN catalog_services s ON s.id = f.id
    ORDER BY f.score DESC
    LIMIT $5
    `,
    [input.organizationId, input.utterance, input.areaId ?? null, queryVec, k]
  );

  const completion = await openai.chat.completions.create({
    model: AGENT_MODEL, // gpt-4o
    temperature: 0.1,
    max_tokens: 800,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "Você classifica pedidos em serviços do catálogo Orchestra. " +
          "Escolha no máximo um service_id da lista de candidatos. " +
          "Se ambíguo, needs_clarification=true e use perguntas_qualificacao. " +
          "Responda apenas JSON com service_id, confidence, needs_clarification, clarification_question, rationale.",
      },
      {
        role: "user",
        content: JSON.stringify({ utterance: input.utterance, candidates: rows }),
      },
    ],
  });

  const parsed = MatchSchema.safeParse(
    JSON.parse(completion.choices[0]?.message?.content || "{}")
  );
  if (!parsed.success) {
    throw new Error(`Classificação inválida: ${parsed.error.message}`);
  }
  return { match: parsed.data, candidates: rows };
}
```

### Core abstractions (this use case)

| Abstraction | Role |
|-------------|------|
| `catalog_services` | Canonical CRUD entity (form UI + AI source of truth) |
| `catalog_service_embeddings` | Derived AI index (rebuildable; never hand-edited) |
| `search_tsv` / `search_text` | Lexical mirror of embeddable document shape |
| `composeServiceDocument(service)` | Pure function: row + joins → text for embed + FTS |
| `classifyCatalogRequest` | Retrieval shortlist → gpt-4o structured decision |

### Pitfalls (specific)

1. **Filter-after-HNSW recall collapse** — With `ativo = true` / `area_id` filters, HNSW applies filters *after* the ANN scan; few rows may survive. Mitigate: partial index `WHERE ativo = true`, raise `hnsw.ef_search`, or enable `hnsw.iterative_scan` (pgvector docs). For single-tenant hundreds of services, exact `ORDER BY embedding <=>` without ANN is fine until scale forces HNSW.
2. **Embedding stale after soft-delete** — Leaving inactive vectors in the index pollutes ANN neighbors. Always delete or exclude `ativo = false` rows from `catalog_service_embeddings` on soft-delete (prefer delete row).
3. **Dual write drift** — If chatbot reads a denormalized JSON cache while forms hit SQL, catalogs diverge. Serve both channels from the same `catalog_services` queries; embeddings are derived only.
4. **PT-BR stemmer vs triggers** — `frases_gatilho` often contain proper nouns / system names; pure FTS may miss. Keep trigram (`%` / `similarity`) on `nome` + gatilhos alongside `tsvector`.
5. **Stuffing full catalog into gpt-4o** — Works for <30 services, collapses cost/quality past that. Always shortlist (hybrid top-k) then classify; do not tool-call the entire table into context.

### Suggested folder structure

```text
src/lib/db/catalog-services-queries.ts   # CRUD + list/filter (human UI)
src/lib/db/catalog-retrieval-queries.ts  # hybrid search SQL only
src/lib/catalog/compose-service-document.ts
src/lib/catalog/embed-service.ts         # OpenAI embed + upsert
src/lib/catalog/classify-request.ts      # shortlist + gpt-4o
src/app/api/catalog/services/route.ts
src/app/api/catalog/services/[id]/route.ts
src/app/api/catalog/classify/route.ts    # AI motor entry (auth-guarded)
```

### Sources

- [pgvector README — querying, HNSW, filtering, hybrid FTS](https://github.com/pgvector/pgvector)
- [pgvector-node — `registerTypes` / `toSql` with node-postgres](https://github.com/pgvector/pgvector-node)
- [OpenAI Embeddings guide — `text-embedding-3-small`, cosine](https://platform.openai.com/docs/guides/embeddings)
- [OpenAI Structured Outputs — schema adherence vs JSON mode](https://platform.openai.com/docs/guides/structured-outputs)
- GSD `ai-frameworks.md` — anti-pattern: LangChain for simple classification/RAG shortlist

---

## 4. Implementation Guidance

### 4.1 Models and params

| Role | Model | Params |
|------|-------|--------|
| Embed document + query | `text-embedding-3-small` | `encoding_format: "float"`; dims **1536** MVP (optionally `dimensions: 512` later for index size) |
| Classify / clarify | `gpt-4o` (`AGENT_MODEL`) | `temperature: 0.1`, `max_tokens: 600–1000`, JSON schema or `json_object` + Zod |
| Cheap router (optional later) | `gpt-4o-mini` | Only if volume justifies pre-filter “in-catalog vs out-of-scope” |

**Distance:** cosine (`<=>` / `vector_cosine_ops`). OpenAI embeddings are L2-normalized; cosine ≡ ranking by inner product.

### 4.2 Recommended schema sketch (conceptual)

```text
catalog_services
  id UUID PK
  organization_id UUID NOT NULL → organizations
  area_id UUID NOT NULL → catalog_areas
  tipo_servico TEXT NOT NULL
  nome TEXT NOT NULL
  descricao TEXT NOT NULL DEFAULT ''
  entregavel_valor TEXT
  custo_tokens INT NULL          -- glossary "token" = hora nominal; UI may hide if Tokens module OFF
  complexidade CHAR(1) CHECK IN ('P','M','G')
  complexidade_label TEXT       -- denormalized display
  frases_gatilho TEXT[] NOT NULL DEFAULT '{}'
  perguntas_qualificacao TEXT[] NOT NULL DEFAULT '{}'
  parametros JSONB NOT NULL DEFAULT '[]'
  entregaveis_totais JSONB NOT NULL DEFAULT '[]'
  sla_text TEXT
  ativo BOOLEAN NOT NULL DEFAULT true   -- soft-delete
  search_text TEXT NOT NULL DEFAULT ''  -- composed document (denorm for FTS)
  search_tsv tsvector GENERATED ALWAYS AS (to_tsvector('portuguese', search_text)) STORED
  content_hash TEXT                     -- hash of compose inputs; skip re-embed if unchanged
  created_at, updated_at

catalog_service_systems          -- N:N
  service_id, system_id, PK(service_id, system_id)

catalog_service_processes        -- N:N
  service_id, process_id, PK(service_id, process_id)

catalog_service_embeddings       -- AI index (derived)
  id UUID PK
  organization_id UUID NOT NULL
  service_id UUID NOT NULL → catalog_services ON DELETE CASCADE
  chunk_kind TEXT NOT NULL DEFAULT 'primary'  -- 'primary' | 'trigger' (optional multi-chunk)
  model TEXT NOT NULL                        -- 'text-embedding-3-small'
  dimensions INT NOT NULL
  content_hash TEXT NOT NULL
  embedding vector(1536) NOT NULL
  created_at
  UNIQUE (service_id, chunk_kind, model)

-- Indexes
CREATE INDEX ON catalog_services (organization_id) WHERE ativo;
CREATE INDEX ON catalog_services USING GIN (search_tsv);
CREATE INDEX ON catalog_services USING GIN (frases_gatilho);
CREATE INDEX ON catalog_services USING GIN (search_text gin_trgm_ops);
CREATE INDEX ON catalog_service_embeddings
  USING hnsw (embedding vector_cosine_ops)
  WHERE chunk_kind = 'primary';  -- optional until N is large
```

**JSONB policy:** use JSONB for `parametros` / `entregaveis_totais` (variable shape). Keep filterable fields as columns (`area_id`, `ativo`, `complexidade`, `tipo_servico`). Do **not** put the sole copy of `nome`/`descricao` only inside JSONB.

### 4.3 Chunking / document shape

One **primary** embeddable document per active service (MVP). Multi-chunk only if gatilhos are many and dilute the vector.

```text
composeServiceDocument(s):
  """
  Serviço: {nome}
  Tipo: {tipo_servico}
  Área: {area.name}
  Entregável: {entregavel_valor}
  Descrição: {descricao}
  Complexidade: {complexidade_label} ({complexidade})
  Sistemas: {systems.map(name).join(", ")}
  Processos AS-IS: {processes.map(name).join(", ")}
  Gatilhos: {frases_gatilho.join(" | ")}
  SLA: {sla_text}
  """
```

**Optional second chunk** (`chunk_kind = 'trigger'`): only `frases_gatilho` joined — improves exact-phrase recall when primary doc is long. Query both; fuse by service_id (max score).

**Do not embed:** `custo_tokens` balances, ledger, secrets, inactive services, internal IDs alone, admin notes, Tokens-module fields when module is OFF (omit from compose if flag false — column may still exist).

### 4.4 Dual-channel contract (no drift)

```text
                    ┌─────────────────────────┐
   Human CRUD ────►│  catalog_services (+N:N) │◄──── Form UI list/get/patch
                    └───────────┬─────────────┘
                                │ after commit (same request or queue)
                                ▼
                    compose → search_text + embeddings upsert/delete
                                │
                                ▼
                    classify / chatbot retrieval API
```

Rules:

- Forms and chatbot **never** maintain separate catalogs.
- API `GET /api/catalog/services` is the human contract; `POST /api/catalog/classify` reads the same tables.
- AI index is **ephemeral**: can be rebuilt from SQL with `content_hash` mismatch scan.
- Soft-delete (`ativo = false`): remove embedding rows immediately; FTS naturally excluded by `WHERE ativo`.

### 4.5 Retrieval API contract (AI motor)

**`POST /api/catalog/classify`** (auth: admin/analista or future bot role)

Input:

```typescript
interface ClassifyCatalogInput {
  utterance: string;           // NL do usuário
  area_id?: string;            // metadata filter
  system_ids?: string[];       // optional intersect via N:N
  complexidade?: "P" | "M" | "G";
  top_k?: number;              // default 8
  mode?: "auto" | "lexical" | "semantic" | "hybrid"; // default hybrid
}
```

Output:

```typescript
interface ClassifyCatalogOutput {
  status: "matched" | "needs_clarification" | "no_match" | "out_of_scope";
  service: null | {
    id: string;
    nome: string;
    tipo_servico: string;
    area_id: string;
    complexidade: "P" | "M" | "G" | null;
    perguntas_qualificacao: string[];
    // form-fill payload — same shape as GET service
    parametros: unknown;
    entregaveis_totais: unknown;
    sla_text: string | null;
    custo_tokens: number | null; // null/omit if Tokens module OFF
  };
  confidence: "high" | "medium" | "low" | "none";
  clarification_question: string | null;
  candidates: Array<{ id: string; nome: string; score: number }>; // for UI/debug
  retrieval: { mode: string; model: string };
}
```

**When to use each retrieval mode (PT-BR)**

| Mode | Use when |
|------|----------|
| Lexical (`tsvector` + `pg_trgm`) | Exact service name, acronym, system name, near-copy of `frases_gatilho` |
| Semantic (vector) | Paraphrase, intent without shared tokens (“preciso de ajuda com fechamento fiscal”) |
| Hybrid (default) | Production chatbot — fuse ranks (weighted sum or RRF) |
| Full-catalog classify | Only smoke tests / orgs with tiny catalogs (< ~25 ativos) |

### 4.6 Sync / invalidation

| Event | Action |
|-------|--------|
| INSERT service (`ativo=true`) | Compose → update `search_text`/`content_hash` → embed → upsert embedding |
| UPDATE fields that affect compose | Same as insert if `content_hash` changed |
| UPDATE only non-compose fields (e.g. internal audit) | Skip embed |
| Soft-delete / `ativo=false` | `DELETE FROM catalog_service_embeddings WHERE service_id = $1` |
| Hard delete | CASCADE from FK |
| Change area/system/process link | Recompose + re-embed (names appear in document) |
| Rename system/process | Either: (a) trigger re-embed linked services, or (b) nightly rebuild job — prefer (a) for linked services only |
| Embedding model bump | Batch rebuild all; keep `model` column; queries filter current model |

**Implementation preference:** synchronous embed in API request for MVP (catalog edits are rare, low latency OK). If OpenAI latency is painful, enqueue with `embedding_status: pending|ready|error` on service row — UI still works; AI skips `pending`.

**Cache:** no Redis required for MVP. If adding HTTP cache later, key by `organization_id` + `services.updated_at` max; invalidate on any catalog write.

### 4.7 gpt-4o pipeline (market-leading without over-engineering)

Recommended MVP pipeline:

1. **Guard:** empty / too-short utterance → `no_match`
2. **Hybrid retrieve** top-k (8) with metadata filters
3. **gpt-4o structured classify** over candidates only (not open-world invention of IDs)
4. If `needs_clarification` → ask one question from `perguntas_qualificacao` or model paraphrase
5. On confirm → return full service DTO for form fill / demand hook

**Tool-calling:** optional later (`search_catalog` tool) if conversational multi-turn agent grows. For MVP, server-side retrieve + single completion is more controllable and cheaper.

**RAG vs classification:** this is **classification over retrieved candidates**, not free-form RAG Q&A. Do not ask gpt-4o to “answer from documents”; ask it to **select an ID or abstain**.

### 4.8 Module boundary (Catalog always-on vs Tokens)

| Concern | Catalog (always-on) | Tokens module (feature flag) |
|---------|---------------------|------------------------------|
| CRUD serviços, áreas, sistemas, N:N processos | ✅ | — |
| `frases_gatilho`, `perguntas_qualificacao`, embeddings | ✅ | — |
| Form browse/fill | ✅ | — |
| Classify API | ✅ | — |
| `custo_tokens` column | Store nullable; hide in UI/API when flag OFF | Show + edit when ON |
| Ledger, balances, capacity, demands | ❌ not in catalog tables | Own tables when enabled |
| Demand-creation motor | Hook: `service_id` FK only | Consumes active catalog |

Catalog AI retrieval **must not** JOIN ledger tables. Feature flag gates UI fields and Tokens APIs only.

### 4.9 What NOT to store in the AI index

- Secrets, API keys, session data
- Inactive (`ativo=false`) services
- Ledger balances, token wallets, demand history
- PII beyond what is already in service description (prefer not embedding responsible emails)
- Raw `parametros` schemas if huge — summarize labels only in compose text
- Internal scoring / admin governance prompts (future admin product — separate store)

### 4.10 Brownfield pitfalls (Orchestra)

- Reuse `catalog_areas` / `catalog_systems`; do not create parallel “TokenLab areas”
- Naming: product “token” ≠ crypto ≠ BPMN token — document in glossary; column `custo_tokens` is intentional
- Auth: all new routes use `requireAuth` + `organization_id` from `getOrganizationId()` — same as existing catalog
- Human-first: `/catalog` CRUD and list work with `OPENAI_API_KEY` absent; only classify/embed endpoints fail closed
- Avoid second vector DB (Pinecone/Qdrant) until pgvector proves insufficient — ops already run Postgres
- `supabase/migrations` is legacy mirror — new DDL goes to `db/migrations/`

### 4.11 Core pattern (sync after CRUD)

```typescript
// After successful INSERT/UPDATE of catalog_services (+ links loaded):
import { composeServiceDocument } from "@/lib/catalog/compose-service-document";
import { upsertServiceEmbedding } from "@/lib/catalog/embed-service";

const doc = composeServiceDocument(serviceWithJoins);
await pool.query(
  `UPDATE catalog_services SET search_text = $2, content_hash = $3, updated_at = now()
   WHERE id = $1`,
  [service.id, doc.text, doc.hash]
);

if (service.ativo) {
  await upsertServiceEmbedding({
    organizationId: service.organization_id,
    serviceId: service.id,
    text: doc.text,
    contentHash: doc.hash,
  });
} else {
  await pool.query(
    `DELETE FROM catalog_service_embeddings WHERE service_id = $1`,
    [service.id]
  );
}
```

### 4.12 Tool use / state / context window

| Topic | Guidance |
|-------|----------|
| Tool use | MVP: none. Phase 2 conversational agent: one tool `search_catalog(filters)` returning shortlist DTOs |
| State | Stateless classify per request; clarification turns store `candidate_ids` in chat session (existing chat tables or ephemeral client state) — not in embeddings |
| Context window | Pass ≤8 candidates with trimmed fields (`nome`, `tipo`, `descricao`≤500 chars, `gatilhos`, `perguntas`); never dump `entregaveis_totais` blobs into the classifier prompt |

---

## 4b. AI Systems Best Practices

### 4b.1 Structured Outputs (Zod — TypeScript stand-in for Pydantic)

Define the classifier output schema with Zod (already in repo). Prefer OpenAI Structured Outputs (`json_schema` + `strict`) on supported `gpt-4o` snapshots; until call sites migrate, keep `response_format: { type: "json_object" }` + Zod `safeParse` (current `callJsonAgent` pattern).

```typescript
import { z } from "zod";

export const CatalogMatchSchema = z.object({
  service_id: z.string().uuid().nullable(),
  confidence: z.enum(["high", "medium", "low", "none"]),
  needs_clarification: z.boolean(),
  clarification_question: z.string().nullable(),
  rationale: z.string().max(500),
});

export type CatalogMatch = z.infer<typeof CatalogMatchSchema>;
```

**Integration with this stack**

- Framework: raw OpenAI Node SDK (not LangChain `.with_structured_output()`).
- Validate with `CatalogMatchSchema.safeParse`.
- **Retries:** 1 automatic retry on parse failure with error feedback (“JSON inválido: …”); log `[catalog-classify]` with `organization_id`, utterance hash, candidate ids — never log full PII payloads in production if descriptions contain sensitive data.
- **Surface to user:** after retry fail → `status: "no_match"` + generic “não consegui classificar; use o formulário”.
- Reject `service_id` not in candidate set (hallucinated UUID) → treat as parse failure / forced `no_match`.

### 4b.2 Async-First Design

- OpenAI Node SDK methods are async; Route Handlers already `await`.
- **Mistake to avoid:** nesting `asyncio`-style patterns or spawning unmanaged fire-and-forget embeds without error surfacing — in Node, use `await upsertServiceEmbedding` in the request or a real job table; do not `.then()` without logging.
- Pool: register pgvector types once per client (`pgvector.registerTypes`) when checking out from pool if using parsers.
- **Stream vs await:** stream tokens for chatbot UX replies; **await** full completion for classification JSON (must validate schema before acting). Do not stream structured match payloads.

### 4b.3 Prompt Engineering Discipline

- **System:** role + rules (pick only from candidates, abstain, clarify).
- **User:** utterance + JSON candidates only — no business policy essays in user turn.
- Few-shot: 2–3 static examples of ambiguous PT-BR requests in the **system** prompt if eval shows confusion; avoid dynamic few-shot retrieval until catalog is large.
- Always set `max_tokens` (classifier ≤1000); never unbounded.
- Temperature ≤0.2 for match decisions.

### 4b.4 Context Window Management

- Catalog classification is shortlist-based — not long-document RAG. Truncate `descricao` in the prompt; full text remains in DB for the form.
- If candidate count grows, reduce k or drop lowest hybrid scores before calling gpt-4o.
- Conversational follow-up: keep running summary of clarifications (≤500 tokens), not full chat dump.
- Future autonomous demand motor: compact prior tool results; do not re-send embedding vectors to the LLM.

### 4b.5 Cost and Latency Budget

Assumptions (order-of-magnitude, verify with current OpenAI pricing):

| Step | Typical cost drivers | Latency |
|------|----------------------|---------|
| Embed query (`text-embedding-3-small`) | ~10–50 tokens / request | ~50–150 ms |
| Hybrid SQL | Local PG | <50 ms at org scale |
| gpt-4o classify | ~800–2000 input tokens (8 candidates) + ~150 out | ~500–1500 ms |
| Embed on CRUD | One doc ~200–400 tokens | Acceptable sync |

**Budget tactics**

- Exact-match cache: normalize utterance → if equals a `frase_gatilho`, skip LLM (return that service).
- Semantic cache (optional later): hash of query embedding rounded / Redis — only if traffic warrants.
- Use `gpt-4o-mini` only for binary “is this a catalog request?” if volume spikes; keep final ID pick on `gpt-4o` until eval says otherwise.
- Do not re-embed on every GET; only on content_hash change.

---

## 5. Eval dimensions (for later milestone)

| Dimension | How to measure |
|-----------|----------------|
| Top-1 accuracy | Gold utterance → expected `service_id` |
| Top-k recall | Gold id in hybrid shortlist before LLM |
| Clarification precision | Model asks clarify iff human judge says ambiguous |
| False positive rate | Out-of-scope utterances must not match high confidence |
| Latency p95 | End-to-end classify |
| Sync freshness | After UPDATE, classify uses new gatilho within same request / <5s if async |
| Dual-channel parity | Form GET fields ≡ classify `service` payload for same id |
| Abstain quality | Prefer `no_match` over wrong high-confidence match |

**Fixture approach:** JSONL of `{utterance, area_id?, expected_service_id|null, expect_clarify:bool}` from TokenLab real phrases + Orchestra synthetic paraphrases. Run in Vitest with mocked OpenAI for CI; periodic live eval script (like existing transcript benchmarks).

---

## 6. Recommended decision table

| Decision | Recommendation | Why |
|----------|----------------|-----|
| Canonical store | PostgreSQL relational + selective JSONB | Single SoT with existing catalog; human CRUD without AI |
| Vector store | pgvector in same DB | No new ops surface; joins with `ativo`/`area_id` |
| Lexical search | `tsvector` portuguese + `pg_trgm` | PT-BR names/acronyms; complements vectors |
| Default retrieval | Hybrid shortlist → gpt-4o classify | Market quality without stuffing full catalog |
| Embedding model | `text-embedding-3-small` @ 1536 | Cost/quality; OpenAI cosine-friendly |
| Classifier model | `gpt-4o` structured JSON + Zod | Already standardized in Orchestra agents |
| Orchestration framework | None (raw SDK) | Fits Next.js/`pg`; avoid LangChain/LlamaIndex until needed |
| New npm deps | `pgvector` only (zod/openai exist) | Minimal surface |
| Chunking | 1 primary doc/service (+ optional trigger chunk) | Services are short structured records |
| Sync | Sync embed on write; delete on soft-delete | Prevents stale ANN; simple MVP |
| Tokens fields | Nullable `custo_tokens`; no ledger in catalog | Module OFF safe |
| External search (Elastic) | Not for MVP | Premature at org catalog scale |
| Tool-calling agent | Defer | Server retrieve + one completion is enough |
| Inactive in index | Never | Pollutes neighbors |
| Dual channel | Same SQL entities | Prevents form/chatbot drift |

---

## 7. Implementation checklist (planning handoff)

- [ ] Migration: `catalog_services` + N:N + embeddings + extensions `vector`, `pg_trgm`
- [ ] Queries module + API CRUD (AI-agnostic)
- [ ] `composeServiceDocument` + content_hash
- [ ] Embed upsert/delete hooks on write
- [ ] `POST /api/catalog/classify` hybrid pipeline
- [ ] Feature flag: hide `custo_tokens` when Tokens OFF
- [ ] Vitest: compose hash stability, soft-delete removes embedding, Zod reject hallucinated ids
- [ ] Eval JSONL seed (follow-up phase)

---

*End of AI-SPEC — Catalog Services Storage*
