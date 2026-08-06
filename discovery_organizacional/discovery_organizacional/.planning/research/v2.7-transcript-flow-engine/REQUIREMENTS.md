# Requirements — v2.7 Motor de Fluxo por Transcrição

**Milestone:** v2.7  
**Defined:** 2026-07-01  
**Core Value:** Analistas importam transcrições de reunião (até 1h) e obtêm fluxograma BPMN correto — atividades retangulares, gateways só onde há bifurcação real, verbos no infinitivo.

**Total v2.7:** 14 requisitos (TFX-01 a TFX-14)

---

## Requisitos

### Extração semântica (TFX-01 a TFX-05)

| ID | Descrição | Prioridade | Phase |
|----|-----------|------------|-------|
| TFX-01 | Detectar formato `meeting_transcript` (VTT, texto com speakers) | Must | 34 |
| TFX-02 | Parser de turnos: speaker, timestamp opcional, texto normalizado | Must | 34 |
| TFX-03 | Identificar analista(s)/expert(s) que descrevem o processo vs facilitadores | Must | 34 |
| TFX-04 | Agent Opus extrai `ProcessModel` JSON tipado (activities, gateways, events, systems, actors, edges) | Must | 35 |
| TFX-05 | Traceability: cada elemento referencia trecho/turno da transcrição | Should | 35 |

### BPMN e emissão (TFX-06 a TFX-09)

| ID | Descrição | Prioridade | Phase |
|----|-----------|------------|-------|
| TFX-06 | Regra: gateway só se ≥2 caminhos distintos; atividades nunca `{...}` | Must | 36 |
| TFX-07 | Emissor determinístico ProcessModel → Mermaid LR + classDef | Must | 36 |
| TFX-08 | Lint BPM existente passa sem erros; gateway ratio dentro do limiar golden | Must | 36 |
| TFX-09 | Verbo infinitivo em atividades; eventos substantivo+particípio | Must | 36 |

### Escala e integração (TFX-10 a TFX-14)

| ID | Descrição | Prioridade | Phase |
|----|-----------|------------|-------|
| TFX-10 | Pipeline sequencial map-reduce para transcrições >40k chars (1h) | Must | 37 |
| TFX-11 | Integrar em `generate-from-docs` quando há VTT/transcrição | Must | 38 |
| TFX-12 | Harness de regressão com golden NPS VTT + métricas automatizadas | Must | 33 |
| TFX-13 | Script `npm run benchmark:transcript-flow` compara baseline vs novo motor | Must | 33 |
| TFX-14 | Feature flag `TRANSCRIPT_FLOW_ENGINE=1` para rollout gradual | Should | 38 |
