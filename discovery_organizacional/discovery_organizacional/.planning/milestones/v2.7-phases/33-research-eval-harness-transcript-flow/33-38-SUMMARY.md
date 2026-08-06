# Phase 33–38 SUMMARY — Motor de Fluxo por Transcrição

**Completed:** 2026-07-01

## Entregue

### Phase 33 — Eval Harness
- `eval-metrics.ts` + golden `nps-vtt-golden.json`
- `npm run benchmark:transcript-flow` (motor legado)
- `npm run benchmark:transcript-models` (multi-modelo)

### Phase 34 — Transcript Parser
- `parse-meeting-transcript.ts` (VTT Teams, DOCX, `Speaker: texto`)
- `detect-meeting-transcript.ts`
- `extract-text.ts` preserva speakers no VTT extraído
- `detect-flowchart-format`: `meeting_transcript`

### Phase 35 — ProcessModel + Extractor
- `process-model-extractor.ts` (Anthropic + OpenAI)
- `anthropic-json-client.ts`
- IR tipada `ProcessModel`

### Phase 36 — BPMN Enforcer + Emitter
- `bpmn-enforcer.ts` — reclassifica `{Preparar NPS}` → `[Preparar NPS]`
- `process-model-to-mermaid.ts` — emissão determinística

### Phase 37 — Long Meeting
- `long-meeting-pipeline.ts` — map-reduce sequencial por turnos

### Phase 38 — Integração
- `generate-from-docs-pipeline.ts` usa `runTranscriptFlowPipeline` quando detecta transcrição
- Flag opt-out: `TRANSCRIPT_FLOW_ENGINE=0`
- Env: `TRANSCRIPT_EXTRACTOR_PROVIDER`, `TRANSCRIPT_EXTRACTOR_MODEL`, `TRANSCRIPT_MERGE_MODEL`

## Uso

```env
TRANSCRIPT_EXTRACTOR_PROVIDER=anthropic
TRANSCRIPT_EXTRACTOR_MODEL=claude-opus-4-6
TRANSCRIPT_MERGE_MODEL=claude-sonnet-4-6
ANTHROPIC_API_KEY=...
OPENAI_API_KEY=...
```

## Testes

```bash
npx vitest run src/lib/flowchart/transcript-flow/
npm run benchmark:transcript-models
```
