# Orchestra — Discovery Organizacional

## What This Is

**Orchestra** é uma plataforma B2B de governança e mapeamento de processos para analistas da Foursys. O fluxograma AS-IS editável é o artefato central — importação visual topology-first, editor blueprint, automação e score sobre processos mapeados. Em v3.0 o produto ganha **catálogo de serviços por área** (dicionário tipificado + vínculos a processos/sistemas) com storage AI-ready para formulário e chatbot, **analytics**, e um **módulo Tokens** (capacidade) habilitável por cliente.

## Current Milestone: v3.1 Catálogo Enrichment

**Goal:** Enriquecer o catálogo de serviços com palavras-chave, SLA tipado, entregáveis N com custo, formulário de qualificação e subserviços com triagem — sem quebrar classify/Tokens de v3.0.

**Target features:**
- Palavras-chave (rename UX de frases de gatilho; SQL/pipeline intactos)
- SLA tipado por serviço + indicador de estouro na demanda
- Múltiplos entregáveis (tabela filha) com `custo_tokens` e SLA opcional por linha
- Formulário de qualificação tipado (soft gate + snapshot na demanda)
- Subserviços 1 nível + triagem; classify pai+filho; débito no filho

**Azure:** Feature [#9690](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/9690) · Atividades #10594–#10598  
**Discuss:** 2026-07-30 — CONTEXT locked em fases 59–63

## Previous State (v3.0 shipped 2026-07-20)

**Shipped:** Catálogo de serviços (CAT), AI retrieval (AIR), Tokens (TOK), Analytics (ANL), stub GOV — Phases 52–58. Ver `.planning/milestones/v3.0-ROADMAP.md`.

## Previous State (v2.9 archived 2026-07-20)

**Shipped (com UAT visual pendente):** Milestone v2.9 Granularidade Operacional e Automação por Bloco — Phases 43–51.

Detalhamento operacional por ação, grupo de automação (subprocesso), edges animadas, jornada Discovery. UAT humano de chrome/visual permanece dívida documentada (UI-03 / checkpoints Phase 48–50).

## Previous State (v2.8 shipped 2026-07-06)

**Shipped:** Milestone v2.8 Protocolo de Testes de Regressão — Phases 39–42

## Previous State (v2.7 shipped 2026-07-06)

**Shipped:** Motor de Fluxo por Transcrição — Phases 33–38

## Previous State (v2.6 shipped 2026-06-30)

**Shipped:** Storage Filesystem Local — Phases 31–32

## Previous State (v2.5 shipped 2026-06-30)

**Shipped:** Milestone v2.5 Criação Documental com IA — Phases 26–30

## Core Value

Analistas conseguem mapear, editar e governar processos de ponta a ponta sem depender da IA para cada alteração — e governam o dicionário de serviços por área; o mesmo catálogo alimenta form e agente; Tokens é módulo comercial opcional; analytics mostram uso e cobertura.

## Requirements

### Validated

- ✓ Motor topology-first de importação PDF/PNG/SVG → `ImportGraph` → canvas — v1.0
- ✓ Editor React Flow AS-IS editável com autosave e tipos BPM — existente
- ✓ Schema `ReactFlowJson` v2 backward-compatible + `migrateReactFlowJson()` — v2.0
- ✓ Undo/redo, copy/paste, pan RMB, scroll página, conexões livres — v2.0
- ✓ Helper lines OSS, markers, tipos de edge, label WYSIWYG, design blueprint — v2.0
- ✓ Edges reconectáveis + registry customizado + import round-trip SCHM-03 — v2.0
- ✓ Path editável (control points) + proximity connect — v2.0
- ✓ Subflows aninhados + richtext inline Tiptap — v2.0
- ✓ Múltiplas edges mesmo par + round-trip SCHM-04 — v2.1
- ✓ Handles hover-only + geometria losango/formas — v2.1
- ✓ Toolbar edge arrastável, label no path, hover/seleção — v2.1
- ✓ Cores vivas + selo IA + paleta scroll — v2.1 (UI-03 parcial: checkpoint humano pendente)
- ✓ Extração literal IMP-01..05 + segregação LAY-01 + contrato annotations LAY-04 — v2.2
- ✓ Normalizer fiel NOR-01..05 + attach contextual LAY-02 — v2.2
- ✓ Golden Account Plan + compare-fixture + persist comentários LAY-03/UX/FID — v2.2
- ✓ Upload documentos, pipeline 5 agentes, Miro OAuth, export XLSX — existente
- ✓ Storage filesystem local — v2.6
- ✓ Protocolo regressão UC — v2.8
- ✓ Granularidade operacional + automação por bloco (schema/UI) — v2.9 (UAT visual pendente)
- ✓ Catálogo de serviços CRUD + vínculos + auditoria (CAT-01..06) — v3.0
- ✓ Embeddings sync-on-write + classify híbrido + eventos (AIR-01..03) — v3.0
- ✓ Módulo Tokens flag + capacity + ledger FSM + showback (TOK-01..04) — v3.0
- ✓ Analytics catálogo/tokens + XLSX + stub governança (ANL-01..04, GOV-01) — v3.0

### Active

- [ ] **KEY-01..02** — Palavras-chave (UX) — Phase 59
- [ ] **SLA-01..04** — SLA tipado + estouro — Phase 60
- [ ] **DEL-01..04** — Entregáveis N + custo — Phase 61
- [ ] **FRM-01..05** — Formulário de qualificação — Phase 62
- [ ] **SUB-01..06** — Subserviços + triagem — Phase 63
- [ ] **UI-03** — Checkpoint humano: scroll + publicação visível em ~700px viewport
- [ ] **UAT-07** — Fechar 6 cenários humanos Phase 7
- [ ] **NYQ-01** — Nyquist retroactive phases 7–9, 11
- [ ] **UAT-v2.2** — Golden ORG + visual Account Plan + E2E OpenAI
- [ ] **UAT-v2.9** — Checkpoints visuais Phase 48–50 (dívida documentada)

### Out of Scope

- React Flow Pro — helper lines e editable edges via OSS
- Multiplayer / CRDT — v3+
- draw.io / BPMN XML — FMT-01/02 adiado
- Reprodução pixel-perfect layout Miro — produto usa dagre LR por design
- Zoom por scroll no canvas — conflita com INTR-04
- SharePoint — adiado (Catálogo de Serviços **entra** em v3.0; SharePoint permanece fora)
- Multi-page PDF completo — apenas página 1 (warning D-09)
- Automação real de RPA / orquestração de bots — fora do escopo
- Multi-tenant row-level — continua single-tenant `ORG_ID`
- Canal WhatsApp / orquestração de canal — periferia TokenLab; não portar
- Painel admin de governança do agente (consultas à base) — **outro produto**; só placeholder de fase futura
- Quota/teto por SKU, mint/burn/wallet, chargeback em R$, bloqueio hard por saldo — fora do núcleo TokenLab

## Context

- Equipe ORG (analistas Foursys), tenant single-tenant `ORG_ID`
- Stack: Next.js 16, PostgreSQL self-hosted, OpenAI gpt-4o, React Flow 12, Vitest
- Catálogo existente: `catalog_areas`, `catalog_systems`, `catalog_responsibles` em `/catalog`
- Pesquisa AI storage: `.planning/research/v3.0-catalog-ai-storage/AI-SPEC.md` (pgvector + FTS híbrido, sem LangChain)
- Scoring: `scoring-engine.ts` sobre respostas de entrevista; independente do módulo Tokens

## Constraints

- **Tech stack**: Next.js App Router, `pg` pool, OpenAI gpt-4o — sem Supabase SDK
- **Editor / catálogo human-first**: CRUD e fluxograma funcionam com IA off
- **Módulo Tokens**: feature flag por cliente; catálogo não depende do ledger
- **Convenções BPM**: Mermaid sempre `flowchart LR`
- **Single-tenant**: `ORG_ID` por ambiente
- **Qualidade**: regressão `npm run test:regression` deve continuar verde
- **Vector**: preferir pgvector no mesmo PostgreSQL; nova dep mínima (`pgvector` npm)

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Fidelidade estrita 1:1 import | Usuário confia que import reproduz diagrama fonte | ✓ Good — v1.0 |
| Schema v2 opcional backward-compatible | Zero migração SQL; extensão incremental | ✓ Good — v2.0 |
| Helper lines OSS (sem RF Pro) | Licença paga inaceitável | ✓ Good — v2.0 |
| Scroll = página; zoom só RMB/middle | INTR-04 explícito | ✓ Good — v2.0 |
| Tiptap v3 inline subflow (sem modal) | Estilo n8n; human-first | ✓ Good — v2.0 |
| appendHumanEdge sem guard duplicata | CONN-03 blocker UAT | ✓ Good — v2.1 |
| semantic-diff por edge.id + campos v2 | Autosave/draft após multi-edge e label drag | ✓ Good — v2.1 |
| annotations[] segregadas do esqueleto | Contexto ≠ nós de fluxo | ✓ Good — v2.2 |
| attachToNodeId === id ReactFlow | Sem mapeamento intermediário em persist | ✓ Good — v2.2 |
| Golden baseline estrutural até curadoria ORG | CI verde sem PDF proprietário | ⚠️ Revisit — UAT ORG |
| v2.9: metadados operacionais no grafo | Automação parcial e soma por etapa | ✓ Shipped (UAT pendente) |
| v2.9: subprocess = automation group | Produto fala em blocos medíveis | ✓ Shipped (UAT pendente) |
| v3.0: reusar `catalog_areas` | Evitar dual source de áreas | ✓ Shipped |
| v3.0: Tokens = módulo flag por cliente | Comercialização seletiva; núcleo catálogo sempre on | ✓ Shipped |
| v3.0: PG + pgvector + FTS; sem LangChain | Dual-channel form/chat; SoT único | ✓ Shipped |
| v3.0: token = 1h (glossário) | ≠ BPMN token / crypto | ✓ Shipped |
| v3.0: governança agente = outro produto | Só stub GOV-01 | ✓ Shipped |
| v3.0: capacidade por área; saldo VIEW | Research Phase 55 (1A–4A) | ✓ Shipped |
| v3.0: showback área + responsável | Research Phase 57 (C) | ✓ Shipped |
| v3.1: keywords = rename UX only | Zero churn schema/classify | Locked discuss |
| v3.1: SLA tipado + badge; sem FSM | Governança de prazo sem engessar Tokens | Locked discuss |
| v3.1: entregáveis = tabela filha + custo | Pacote de valor + base débito futuro | Locked discuss |
| v3.1: form soft + snapshot | Não bloqueia ticket; dados congelados | Locked discuss |
| v3.1: subserviço 1 nível; P/M/G só filho | Catálogo navegável + cobrança precisa | Locked discuss |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-07-30 — milestone v3.1 Catálogo Enrichment started*
