# DB — Flowchart Queries

**Última revisão:** 2026-06-22  
**Fonte:** `src/lib/db/flowchart-queries.ts`, `flow-lanes-queries.ts`, `flow-comments-queries.ts`

**Regra:** nunca acesse `process_flowcharts` fora destes módulos.

---

## Versionamento (`flowchart-queries.ts`)

### getCurrentFlowchart(processId)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Versão **ativa** (fonte de verdade UI) |
| SQL | `status <> 'superseded'`, maior `version`, LIMIT 1 |
| Retorno | `ProcessFlowchart \| null` |

### appendFlowchartVersion(processId, input)

1. `nextVersion = MAX(version)+1`
2. UPDATE versões ativas → `status = 'superseded'`
3. INSERT nova linha (reactflow_json, mermaid, inputs IA, systems, etc.)
4. Índice único parcial `uniq_process_flowcharts_active` garante 1 ativa

### updateActiveFlowchart(processId, patch, expectedGeneration?)

- SET dinâmico só campos definidos
- Se `expected_generation` diverge → **`StaleGenerationError`** (409 na API)
- Incrementa `edit_generation` em autosave otimista

### listFlowchartVersions / getFlowchartByVersion

- Metadados + email `published_by` via JOIN `users`

---

## Chat fluxograma

### loadFlowchartChat / saveFlowchartChatMessage

- Reutiliza `chat_messages` com `metadata.scope = 'flowchart'` e `flowchart_version`

---

## Documentos e inputs IA

### getProcessDocuments(processId)

- `documents.extracted_text` não vazio

### getResponseAnswer(processId, questionNumber)

- Resposta textual Q11/Q12/Q20 para agentes

### insertDocument(processId, fileName, extractedText)

- Upsert `ON CONFLICT (process_id, file_name)`

---

## Review stats

### getFlowchartReviewStats()

- Por processo: conta nós/edges `source === 'ai-generated'` no JSON ativo
- Dashboard filtro "IA não revisada"

---

## Rascunhos

### getFlowchartDraft / upsertFlowchartDraft / deleteFlowchartDraft

- Tabela `flowchart_drafts`; rascunho compartilhável antes de publish

---

## Swim lanes (`flow-lanes-queries.ts`)

| Função | Objetivo |
|--------|----------|
| `listFlowLanes(flowchartId)` | ORDER BY `order_index` |
| `createFlowLane` | Defaults height=160, type=`area` |
| `updateFlowLane` | SET dinâmico |
| `deleteFlowLane` | `boolean` rowCount |

---

## Comentários (`flow-comments-queries.ts`)

| Função | Objetivo |
|--------|----------|
| `listFlowComments(flowchartId)` | `node_id NULL` = global |
| `createFlowComment` | type, references_jsonb |
| `updateFlowComment` / `deleteFlowComment` | CRUD |

---

## Erros de domínio

| Classe | Quando |
|--------|--------|
| `StaleGenerationError` | Conflito autosave — UI mostra dialog merge |
