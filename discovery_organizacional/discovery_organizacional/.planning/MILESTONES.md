## Milestones

## v3.0 Catálogo de Serviços, AI Retrieval e Analytics (Shipped: 2026-07-20)

**Phases completed:** 7 (52–58), ~8 plans  
**Requirements:** 18/18 (CAT/AIR/TOK/ANL/GOV)  
**Audit:** `.planning/milestones/v3.0-MILESTONE-AUDIT.md` — `passed`  
**Known deferred items at close:** 11 (see STATE.md Deferred Items — quick tasks + UAT v2.9)

**Key accomplishments:**
- CRUD de serviços por área com vínculos N:N, auditoria e strip de `custo_tokens` quando Tokens OFF
- Embeddings sync-on-write (pgvector) + compose documental; soft-delete limpa vetores; CRUD human-first sem OpenAI
- Classify híbrido FTS+vector → gpt-4o com rejeição de IDs fora da shortlist + eventos de funil
- Módulo Tokens flaggado: capacity, demands FSM, ledger append-only, balances VIEW; overdraft nunca bloqueia
- Analytics facade (catálogo sempre; tokens null se OFF) + showback área/responsável + export XLSX
- Stub `/governance/agent-queries`, E2E catalog flow e cobertura Vitest ampliada (retrieval/FSM/export)

**Archives:**
- Roadmap: `.planning/milestones/v3.0-ROADMAP.md`
- Requirements: `.planning/milestones/v3.0-REQUIREMENTS.md`
- Audit: `.planning/milestones/v3.0-MILESTONE-AUDIT.md`
- Phases: `.planning/milestones/v3.0-phases/`

**Git:** `feat(52)`…`feat(58)` + `test(v3.0)` + audit; tag `v3.0`

---

## v2.9 Granularidade Operacional e Automação por Bloco (Archived: 2026-07-20)

**Phases:** 43–51 (implemented; UAT visual pendente em 48–50)  
**Focus:** Tempo/responsável/sistemas por ação; subprocesso como grupo de automação parcial; edges animadas; jornada Discovery; UX subprocesso / painéis

**Shipped with known debt:**

- UAT-v2.9 — checkpoints visuais Phase 48–50
- UI-03 — scroll/publicação em ~700px (pré-existente)

**Key phases:**

1. Phase 43 — Schema & agregados operacionais
2. Phase 44 — Painel de ação
3. Phase 45 — Grupo de automação (subprocesso)
4. Phase 46 — Edges de transferência animadas
5. Phase 47 — Jornada Discovery & Potencial
6. Phases 47.1–51 — Agregados seleção, UX subprocesso, painel flutuante, visualização simples

**Archives:**

- Roadmap: `.planning/milestones/v2.9-ROADMAP.md`

---

## v2.8 Protocolo de Testes de Regressão (Shipped: 2026-07-06)

**Phases completed:** 4 phases (39–42)  
**Focus:** `npm run test:regression` + Playwright smoke + `docs/TEST-PROTOCOL.md`

---

## v2.6 Storage Filesystem Local (Planning: 2026-06-30)

**Phases planned:** 2 phases (31–32), 10 requirements  
**Focus:** Binários no disco do servidor sem MinIO; pasta criada no setup; S3 opcional

**Key phases:**

1. Phase 31 — Módulo filesystem + ensureStorageRoot + facade + Docker volume
2. Phase 32 — Integração upload/download v2.5

---

## v2.5 Criação Documental com IA (Shipped: 2026-06-30)

**Phases completed:** 5 phases (26–30)  
**Audit:** [`.planning/v2.5-MILESTONE-AUDIT.md`](v2.5-MILESTONE-AUDIT.md) — status `passed`

**Key accomplishments:**

- MinIO/S3 storage + extract-text unificado
- Biblioteca persistente + download presigned
- from-documents + generate-from-docs
- Anti-redundância + jornada discovery

**Archives:** Roadmap/requirements in `.planning/` (superseded by v2.6)

---

## v2.5 Criação Documental com IA (Planning: 2026-06-30) — superseded

**Phases planned:** 5 phases (26–30), 26 requirements  
**Focus:** Multi-doc na criação + biblioteca persistente consultável/download + consolidação IA → fluxograma único

**Key phases:**

1. Phase 26 — Storage + extração docx/vtt
2. Phase 27 ★ — Biblioteca persistente (listar, baixar, ver contexto, aba Fontes)
3. Phase 28 — Criação multi-doc em `/processes/new`
4. Phase 29 — Consolidação IA + pipeline fluxograma
5. Phase 30 — Jornada discovery anti-redundância

**Archives (when shipped):**

- Roadmap: `.planning/ROADMAP.md`
- Requirements: `.planning/REQUIREMENTS.md`
- Research: `.planning/research/`

---

## v2.2 Importação Literal em Camadas (Shipped: 2026-06-25)

**Phases completed:** 4 phases (16–19), 12 plans  
**Audit:** [`.planning/milestones/v2.2-MILESTONE-AUDIT.md`](milestones/v2.2-MILESTONE-AUDIT.md) — status `passed`  
**Known deferred items at close:** 4 (see STATE.md Deferred Items)

**Key accomplishments:**

1. LAY-04: `ImportAnnotation` + `annotations?` em `ImportGraph` e schema Zod vision backward-compatible
2. IMP/LAY-01: pipeline pdf-fusion com segregação contextual (strips + fusão Dice + visão esqueleto)
3. NOR/LAY-02: normalizer sem perda lógica — tamanho uniforme, multi-gateway, placeholders órfãos, attach por proximidade
4. FID-01..04: golden Account Plan (18 nós), compare-fixture commentCoverage, harness `golden-fusion.mjs`
5. LAY-03/UX-01..02: `persistVisualImport` grava `flow_node_comments` no primeiro import

**Known gaps (partial UAT):**

- Golden curado contra PDF real ORG via `GOLDEN_EXTRACT=1`
- E2E integration OpenAI (`IMPORT_FIXTURE_PDF_PATH` + `OPENAI_API_KEY`)
- UAT visual: Account Plan no canvas + comentários no popover

**Archives:**

- Roadmap: `.planning/milestones/v2.2-ROADMAP.md`
- Requirements: `.planning/milestones/v2.2-REQUIREMENTS.md`
- Audit: `.planning/milestones/v2.2-MILESTONE-AUDIT.md`
- Phases: `.planning/milestones/v2.2-phases/`

---

## v2.1 Editor Polish & Conexões Livres (Shipped: 2026-06-24)

**Phases completed:** 4 phases (12–15), 10 plans  
**Audit:** [`.planning/milestones/v2.1-MILESTONE-AUDIT.md`](milestones/v2.1-MILESTONE-AUDIT.md) — status `tech_debt`  
**Known deferred items at close:** 8 (see STATE.md Deferred Items)

**Key accomplishments:**

1. CONN-03: múltiplas edges no mesmo par via `appendHumanEdge` — guard de duplicata eliminado
2. SCHM-04: round-trip migrate/serialization de `controlPoints`, `edgePathMode`, `extent`, `labelOffset`
3. CONN-04/05: handles hover-only com linger 175ms + alinhamento geométrico losango/formas
4. EDGE-08/09/10: toolbar arrastável, label drag no path, hover/seleção visual
5. DSGN-03/04: tokens visuais mais vivos + `AiSourceBadge` compartilhado
6. `semantic-diff`: detecção de multi-edge e campos v2 para autosave/draft

**Known gaps (tech debt):**

- UI-03 checkpoint humano Task 15-03-02 (~700px viewport, publicação visível)
- UAT manual browser: CONN-03/04/05, EDGE-08/09/10, DSGN-03/04
- UAT Phase 7 herdado (6 cenários pan RMB/scroll/toolbar)

**Archives:**

- Roadmap: `.planning/milestones/v2.1-ROADMAP.md`
- Requirements: `.planning/milestones/v2.1-REQUIREMENTS.md`
- Audit: `.planning/milestones/v2.1-MILESTONE-AUDIT.md`
- Phases: `.planning/milestones/v2.1-phases/`

---

## v2.0 Blueprint AS-IS Interativo (Shipped: 2026-06-23)

**Phases completed:** 5 phases (7–11), 19 plans, 23 tasks  
**Audit:** [`.planning/milestones/v2.0-MILESTONE-AUDIT.md`](milestones/v2.0-MILESTONE-AUDIT.md) — status `tech_debt`  
**Known deferred items at close:** 3 (see STATE.md Deferred Items)

**Key accomplishments:**

1. Schema `ReactFlowJson` v2 backward-compatible com `migrateReactFlowJson()` em todos os entry points
2. Editor profissional: undo/redo, copy/paste, pan RMB, conexões livres 4 lados, helper lines OSS
3. Edges customizáveis: markers, tipos, reconexão fluida, control points Bezier/Step, proximity connect
4. Visual blueprint neutro + label WYSIWYG + resize elegante
5. Subflows aninhados com richtext inline (Tiptap v3) no canvas
6. Import round-trip SCHM-03 preserva campos v2 pós-import

**Known gaps (tech debt):**

- UAT humano Phase 7 (pan RMB, scroll, edge toolbar) — 6 cenários pendentes
- Nyquist parcial em phases 7–9 e 11

**Archives:**

- Roadmap: `.planning/milestones/v2.0-ROADMAP.md`
- Requirements: `.planning/milestones/v2.0-REQUIREMENTS.md`
- Audit: `.planning/milestones/v2.0-MILESTONE-AUDIT.md`
- Phases: `.planning/milestones/v2.0-phases/`

---
