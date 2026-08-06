# Agentes IA — Pipeline Fluxograma (5 agentes)

**Última revisão:** 2026-06-22  
**Fontes:** `src/lib/agents/*`, `src/lib/agents/openai-client.ts`

Modelo padrão: **gpt-4o** via `callJsonAgent` / `callTextAgent`.

---

## Infraestrutura

### getOpenAI() / callJsonAgent<T> / callTextAgent

| Campo | Detalhe |
|-------|---------|
| Objetivo | Singleton OpenAI + parse JSON estrito |
| Erros | Lança se `OPENAI_API_KEY` ausente ou JSON inválido |

### newAiRun(model?)

Gera `ai_run_id` + `ai_model` para atribuição em nós `source`.

---

## Pipeline (opt-in — nunca automático no bootstrap)

| # | Função | Arquivo | Entrada | Saída | Rota |
|---|--------|---------|---------|-------|------|
| 1 | `runInputValidator` | input-validator.ts | Q11/Q12/Q20 + documents + freeform | `ConsolidatedInput` | validate-input |
| 2 | `runCoherenceValidator` | coherence-validator.ts | ConsolidatedInput | `CoherenceResult` | validate-input |
| 3 | `runExceptionReviewer` | exception-reviewer.ts | ConsolidatedInput coerente | `ReviewForm` | review |
| 4 | `runApprover` | approver.ts | Mermaid + pedido usuário | accept/needs_review/reject | chat |
| 5 | `runMermaidGenerator` | mermaid-generator.ts | Consolidated + Review + Answers | mermaid + systems | approve |

**Agent 5** converte output para React Flow via `mermaidToReactFlow` na rota approve.

Convenções BPM: [../lib/flowchart/converters-and-layout.md](../lib/flowchart/converters-and-layout.md), `mermaid-bpm.ts`.

Inputs documentais: [../lib/document-pipeline.md](../lib/document-pipeline.md).
