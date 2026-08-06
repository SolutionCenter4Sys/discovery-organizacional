# Orchestra — Roadmap

> **Milestone v3.1 Catálogo Enrichment** — Phases 59–63  
> Continuação após v3.0 (Phases 52–58).

---

## Milestones

- 🚧 **v3.1 Catálogo Enrichment** — Phases 59–63 (in planning)
- ✅ **v3.0 Catálogo de Serviços, AI Retrieval e Analytics** — Phases 52–58 (shipped 2026-07-20)
- ✅ **v2.9 Granularidade Operacional e Automação por Bloco** — Phases 43–51 (shipped 2026-07-10; UAT visual pendente)
- ✅ **v2.8 Protocolo de Testes de Regressão** — Phases 39–42 (shipped 2026-07-06)
- ✅ **v2.7 Motor de Fluxo por Transcrição** — Phases 33–38 (shipped 2026-07-06)
- ✅ **v2.6 Storage Filesystem Local** — Phases 31–32 (shipped 2026-06-30)
- ✅ **v2.5 Criação Documental com IA** — Phases 26–30 (shipped 2026-06-30)

---

## Phases (v3.1)

### Phase 59: Catálogo — Palavras-chave

**Goal:** Rename de produto “frases de gatilho” → “palavras-chave” sem churn de schema/classify  
**Azure:** [#10598](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/10598)  
**Requirements:** KEY-01, KEY-02 ✅  
**Status:** Executed 2026-07-30 (UAT visual opcional)  
**Context:** `.planning/phases/59-catalogo-palavras-chave/CONTEXT.md`  
**Success criteria:**

1. UI do catálogo usa label “Palavras-chave”
2. CRUD persiste no mesmo array SQL (`frases_gatilho`)
3. Classify continua batendo nos mesmos serviços após o rename
4. Docs/handoff alinhados ao vocabulário

**Plans:** 1/1

Plans:

- [x] 59-01-PLAN.md — Rename label-only (UI + compose + handoff doc), sem migration nem rename de campo JSON

### Phase 60: Catálogo — SLA por serviço

**Goal:** SLA tipado + exibição + indicador de estouro na demanda (sem regra FSM)  
**Azure:** [#10594](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/10594)  
**Requirements:** SLA-01..04  
**Depends on:** — (prepara herança para 63)  
**Context:** `.planning/phases/60-catalogo-sla-por-servico/CONTEXT.md`  
**Success criteria:**

1. Analista cadastra valor + unidade (+ texto opcional) no serviço
2. Detalhe do serviço e da demanda mostram o SLA
3. Demanda com Tokens ON exibe badge/indicador de estouro
4. Update de SLA aparece no audit genérico

**Plans:** 3/3 plans complete

Plans:
**Wave 1**

- [x] 60-01-PLAN.md — Migration 025 + types + helper sla.ts + migrate blocking

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 60-02-PLAN.md — Catalog queries/API/compose + UI form/coluna SLA + docs
- [x] 60-03-PLAN.md — Snapshot na demanda + seletor service_id + badge estouro

### Phase 61: Catálogo — Múltiplos entregáveis de valor

**Goal:** N entregáveis em tabela filha com custo e SLA opcional por linha  
**Azure:** [#10596](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/10596)  
**Requirements:** DEL-01..04  
**Depends on:** Phase 60 (herança de SLA)  
**Context:** `.planning/phases/61-catalogo-multiplos-entregaveis/CONTEXT.md`  
**Success criteria:**

1. CRUD ordenável de N linhas por serviço
2. Cada linha tem `custo_tokens`; SLA vazio herda do serviço
3. Legado `entregavel_valor` migrado sem perda
4. Catálogo/demanda listam o pacote de entregáveis

**Plans:** 2/2 plans complete

### Phase 62: Catálogo — Formulário de qualificação

**Goal:** Form tipado + soft gate + snapshot; builder shadcn com UX de qualidade  
**Azure:** [#10595](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/10595)  
**Requirements:** FRM-01..05  
**Depends on:** — (alimenta triagem na 63)  
**Context:** `.planning/phases/62-catalogo-formulario-qualificacao/CONTEXT.md`  
**Success criteria:**

1. Analista monta form (text/select/boolean/number) no builder
2. Abertura de demanda renderiza e persiste snapshot + respostas
3. Create com required faltando marca “qualificação incompleta”
4. UI consistente com Orchestra (sem editor JSON cru)

**Plans:** 2/2 plans complete

### Phase 63: Catálogo — Subserviços e triagem

**Goal:** Hierarquia 1 nível + classify pai/filho + débito no filho + triagem  
**Azure:** [#10597](https://dev.azure.com/Organizacional-Un2/%C3%81rea%20-%20Automa%C3%A7%C3%A3o/_workitems/edit/10597)  
**Requirements:** SUB-01..06  
**Depends on:** 60 (SLA), 61 (entregáveis), 62 (form)  
**Context:** `.planning/phases/63-catalogo-subservicos-triagem/CONTEXT.md`  
**Success criteria:**

1. Cadastro pai + filhos (1 nível); pai sem P/M/G
2. Classify pode retornar filho; indexação cobre ambos
3. Triagem/abertura escolhe subserviço; demanda referencia o filho
4. Ledger/débito usa custo do filho (fallback pai)
5. SLA/entregáveis herdam ou sobrescrevem do pai

**Plans:** 2/2 plans complete

---

<details>
<summary>✅ v3.1 Catálogo Enrichment (Phases 59–63) — SHIPPED 2026-07-31</summary>

- [x] 59 Palavras-chave · 60 SLA · 61 Entregáveis · 62 Form · 63 Subserviços

</details>

<details>
<summary>✅ v3.0 Catálogo de Serviços, AI Retrieval e Analytics (Phases 52–58) — SHIPPED 2026-07-20</summary>

- [x] Phases 52–58 — ver `.planning/milestones/v3.0-ROADMAP.md`

</details>

<details>
<summary>✅ v2.9 e anteriores</summary>

Ver `.planning/MILESTONES.md` e archives em `.planning/milestones/`.

</details>

---

## Future (beyond v3.1)

- **GOV-F01** — Painel real de governança de agentes
- **CHAT-01 / CHAT-02** — UI conversacional / WhatsApp
- **TOK-F01..F03** — Chargeback R$, bloqueio hard, mint/burn
- **AIR-F01** — Tool-calling multi-step
- **ANL-F01 / ANL-F02** — BI genérico / streaming

Próximo passo: `/gsd-plan-phase 59`
