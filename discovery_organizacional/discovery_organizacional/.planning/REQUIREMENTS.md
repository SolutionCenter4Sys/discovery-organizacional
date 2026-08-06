# Requirements: Orchestra — v3.1 Catálogo Enrichment

**Defined:** 2026-07-30  
**Core Value:** Analistas governam o dicionário de serviços por área; o catálogo alimenta form e agente; Tokens é módulo opcional — este milestone aprofunda fidelidade operacional do catálogo (SLA, valor, qualificação, hierarquia) sem quebrar v3.0.

**Fonte:** Discuss 999.1–999.5 (2026-07-30) · Azure #10594–#10598

## v3.1 Requirements

### Keywords (KEY)

- [x] **KEY-01**: Analista vê e edita o campo como **palavras-chave** (não “frases de gatilho”) na UI do catálogo
- [x] **KEY-02**: Classify/`search_text`/embeddings continuam usando o mesmo array persistido (`frases_gatilho` no SQL) sem migration de rename nem normalização extra

### SLA (SLA)

- [ ] **SLA-01**: Analista cadastra SLA tipado no serviço (`sla_valor` + `sla_unidade` + `sla_text` opcional)
- [ ] **SLA-02**: Catálogo e demanda exibem o SLA do serviço
- [ ] **SLA-03**: Demanda mostra **indicador de estouro** de SLA (informativo; sem alterar FSM de tokens)
- [ ] **SLA-04**: Mudanças de SLA passam pelo `catalog_service_audit` existente; modelo preparado para herança em subserviço

### Entregáveis (DEL)

- [ ] **DEL-01**: Serviço tem N entregáveis em tabela filha (nome, descrição, métrica/unidade opcional, ordenação)
- [ ] **DEL-02**: Cada entregável tem `custo_tokens` próprio
- [ ] **DEL-03**: Cada entregável pode ter SLA opcional; se vazio, herda o SLA tipado do serviço
- [ ] **DEL-04**: Dados legados de `entregavel_valor` / `entregaveis_totais` migram para linhas sem perda de texto

### Formulário de qualificação (FRM)

- [ ] **FRM-01**: Analista monta formulário tipado no serviço (tipos: text, select, boolean, number; required/opções)
- [ ] **FRM-02**: Editor é builder leve shadcn com UX de qualidade e consistência Orchestra
- [ ] **FRM-03**: Solicitante/agente preenche o formulário no fluxo de abertura de demanda
- [ ] **FRM-04**: Demanda persiste **snapshot** do schema + respostas na abertura
- [ ] **FRM-05**: Required incompletos **não bloqueiam** create; demanda fica marcada como qualificação incompleta

### Subserviços e triagem (SUB)

- [ ] **SUB-01**: Catálogo suporta hierarquia de **1 nível** (pai → filhos)
- [ ] **SUB-02**: Pai é agrupador **sem** P/M/G; filhos têm complexidade P/M/G
- [ ] **SUB-03**: Classify indexa pai e filhos; match pode retornar filho
- [ ] **SUB-04**: Abertura/triagem permite escolher o subserviço após classify/form
- [ ] **SUB-05**: Tokens debitam `custo_tokens` do subserviço selecionado (fallback no pai se null)
- [ ] **SUB-06**: Demanda referencia o subserviço escolhido; SLA/entregáveis herdam ou sobrescrevem do pai

## Future Requirements

- Débito automático no ledger por entregável selecionado
- Multi-select / branching no formulário
- Árvore N níveis de subserviços
- Regra FSM / bloqueio por estouro de SLA
- GOV-F01, CHAT-01, TOK-F01..F03 (placeholders pós-v3.0)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Rename coluna SQL `palavras_chave` | Discuss: zero churn (KEY) |
| Normalização keywords (acentos/dedupe) | Explicitamente fora nesta fase |
| SLA na FSM / chargeback | Discuss: só informativo + badge |
| Hard block create por form incompleto | Soft gate (FRM-05) |
| Multi-select / branching form | Diferido |
| Árvore N níveis | Só 1 nível (SUB-01) |
| P/M/G no serviço-pai | Pai = agrupador |
| ITSM externo / WhatsApp | Periferia TokenLab |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| KEY-01 | 59 | Done |
| KEY-02 | 59 | Done |
| SLA-01 | 60 | Pending |
| SLA-02 | 60 | Pending |
| SLA-03 | 60 | Pending |
| SLA-04 | 60 | Pending |
| DEL-01 | 61 | Pending |
| DEL-02 | 61 | Pending |
| DEL-03 | 61 | Pending |
| DEL-04 | 61 | Pending |
| FRM-01 | 62 | Pending |
| FRM-02 | 62 | Pending |
| FRM-03 | 62 | Pending |
| FRM-04 | 62 | Pending |
| FRM-05 | 62 | Pending |
| SUB-01 | 63 | Pending |
| SUB-02 | 63 | Pending |
| SUB-03 | 63 | Pending |
| SUB-04 | 63 | Pending |
| SUB-05 | 63 | Pending |
| SUB-06 | 63 | Pending |

**Coverage:**
- v3.1 requirements: 21 total
- Mapped to phases: 21
- Unmapped: 0

---
*Requirements defined: 2026-07-30*  
*Last updated: 2026-07-30 after new-milestone v3.1*
