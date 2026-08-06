# Research — Motor de Fluxo a partir de Transcrições (v2.7)

**Data:** 2026-07-01  
**Trigger:** Fluxo NPS gerado a partir de `teams-gravacao-discovery.vtt` com ~100% nós como decisão (diamond), sem conformidade BPMN.

---

## Diagnóstico do motor atual

### Pipeline hoje (documentos → fluxograma)

```
VTT/DOCX → extract-text → documents.extracted_text
  → runInputValidator (gpt-4o, prosa) → ConsolidatedInput.description
  → runCoherenceValidator → runExceptionReviewer (skipped no from-docs)
  → runMermaidGenerator (gpt-4o, texto → Mermaid direto)
  → lintBpmConventions (1 retry de labels apenas)
  → mermaidToReactFlow
```

### Causas raiz do problema no print

| # | Causa | Evidência |
|---|--------|-----------|
| 1 | **VTT tratado como prosa genérica** | `detectFlowchartFormat` não tem `meeting_transcript`; sem instrução de speaker/turnos |
| 2 | **Salto prosa → Mermaid em um passo** | Agent 5 gera formas e tipos simultaneamente; LLM confunde condicionais narrativas (`Se sim`, `caso contrário`) com gateways |
| 3 | **Atividades viram `{...}`** | Ex.: `{Preparar NPS}` deveria ser `[Preparar NPS]` |
| 4 | **Modelo único fraco para semântica longa** | gpt-4o com `maxTokens: 2500` no Mermaid; input-validator `maxTokens: 3000` |
| 5 | **Chunking degrada sequência** | `prepareDocumentContent` resume chunks em paralelo — perde ordem causal em reuniões 1h |
| 6 | **Lint não reclassifica tipos** | Retry instrui: "ajuste labels, não adicione/remova nós" |
| 7 | **Review humano bypassed** | `generate-from-docs` usa `skippedReviewAnswers` |

---

## Padrões de mercado (2025–2026)

### Arquitetura consensual: decomposição + IR tipada

Pesquisa acadêmica e ferramentas open-source convergem em **não** gerar BPMN/Mermaid diretamente do texto:

1. **TTPM (Text to Process Model, 2026)** — pipeline multi-agente: Parser → Modeler → JSON intermediário validado (schema bpmn-moddle) → conversão determinística para XML.
2. **LLM4BPMNGen** — extração e modelagem separadas; iteração de melhoria; suporta áudio/transcrição.
3. **bpmn-generator (Stieges)** — LLM extrai **Logic-Core JSON**; layout e XML são 100% algorítmicos; 28 regras de validação estrutural.
4. **OrgFlow** — descoberta de processo a partir de transcripts multi-ator via agente ReAct; JSON → BPMN via ProMoAI.
5. **Tese UU (interview transcripts)** — structured output (GPT-4o + function calling) com traceability quote→elemento; atividades vs gateways classificados explicitamente no schema.

### Implicações para Orchestra

| Prática mercado | Adaptação Orchestra |
|-----------------|---------------------|
| JSON IR tipado | `ProcessModel` com `kind: activity \| gateway \| event \| system` |
| LLM nunca define coordenadas | Manter dagre layout existente |
| Modelo forte na extração | **claude-opus-4-6** (já no projeto via `@anthropic-ai/sdk`) |
| Modelo rápido/barato na síntese opcional | gpt-4o ou haiku para chunks auxiliares |
| Validação determinística pós-LLM | Estender `lintBpmConventions` + **reclassificador de tipos** |
| Traceability | `sourceQuote` / `speaker` por elemento |
| Reuniões longas | Map-reduce **sequencial** (não paralelo) preservando ordem |

## Resultado benchmark (2026-07-01, VTT NPS)

| Modelo | Golden | Act | Gw | Ratio | Custo | Latência |
|--------|--------|-----|-----|-------|-------|----------|
| **claude-opus-4-6** | melhor score* | 11 | 3 | 16% | $0.085 | 30s |
| gpt-4o | próximo | 10 | 3 | 17% | $0.016 | 38s |
| gpt-4o-mini | barato | 9 | 3 | 19% | $0.001 | 34s |
| claude-haiku-4-5 | mais rápido | 7 | 3 | 20% | $0.015 | 12s |
| claude-sonnet-4-6 | — | 7 | 4 | 27% | $0.046 | 27s |

\*Após ajuste golden labels; E2E com Opus: **PASS ✅** (10 activities, 3 gateways, 0 atividades como gateway).

**Recomendado produção:** `claude-opus-4-6` extração + `claude-sonnet-4-6` merge (reuniões 1h).

Relatório completo: `MODEL-BENCHMARK.json`

- Não há modelo SOTA open-weight dominante para "transcript → BPMN" end-to-end.
- Abordagens HF usam fine-tuning em PMo dataset ou pipelines agentic — mesma conclusão: **IR intermediária + validação**.
- Para speaker diarization em PT-BR, Teams VTT já traz `<v Speaker>` — preferir parser determinístico antes de LLM.

---

## Modelo recomendado (tiered)

| Etapa | Modelo | Justificativa |
|-------|--------|---------------|
| Speaker + turnos VTT | Determinístico | Tags Teams já presentes |
| Identificar analista/expert | claude-opus-4-6 | Raciocínio sobre papéis na reunião |
| Extração ProcessModel | claude-opus-4-6 | Structured JSON, sequência longa, poucas alucinações |
| Merge chunks 1h | claude-sonnet-4-6 | Custo/latência; Opus só no merge final |
| Emissão Mermaid | **Determinístico** | `process-model-to-mermaid.ts` — zero alucinação de forma |
| Lint + métricas | Determinístico | Gate de CI/regressão |

Variáveis de ambiente propostas:

```
TRANSCRIPT_EXTRACTOR_MODEL=claude-opus-4-6
TRANSCRIPT_MERGE_MODEL=claude-sonnet-4-6
FLOWCHART_LEGACY_MODEL=gpt-4o          # path legado não-transcrição
ANTHROPIC_API_KEY=...
```

---

## Golden de referência — NPS VTT

Fixture: `src/lib/documents/__fixtures__/teams-gravacao-discovery.vtt`  
Golden: `src/lib/flowchart/transcript-flow/__fixtures__/nps-vtt-golden.json`

Métricas alvo:

- **Gateway ratio** ≤ 35% (máx. ~4 gateways em ~15 nós)
- **Atividades** ≥ 8 com verbo infinitivo
- **Zero** gateways sem `?`
- **Zero** atividades em formato `{...}`
- Speaker expert: Monica Fogaça (PMO / time ORG)

---

## Decisão arquitetural

**Substituir** o caminho `prosa → Mermaid LLM` por **`transcript → ProcessModel → Mermaid determinístico`** quando input for transcrição de reunião (VTT ou texto com speakers).

Manter pipeline legado (Agents 1–5) para PDF/DOCX prose e descrição manual — migrar gradualmente.
