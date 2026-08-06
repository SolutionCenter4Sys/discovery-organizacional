# Pipeline de Documentos — Extração, Detecção e Consolidação

**Última revisão:** 2026-06-22  
**Fonte:** migrado de `.cursor/rules/document-pipeline.mdc`

Este documento descreve o pipeline completo de ingestão de documentos no Discovery Organizacional,
desde o upload pelo usuário até o consumo pelo `input-validator` do AS-IS flowchart.
**Leia este arquivo antes de qualquer alteração nos arquivos listados abaixo.**

---

## Visão geral

Existem dois pontos de entrada de documentos, que convergem para a mesma tabela `documents`:

```
Entrevista / Chat
  └─ DocumentUploader / ChatContainer
       └─ POST /api/document-analysis          ← extrai + persiste extracted_text + analisa Q11..Q20
            └─ documents.extracted_text ──────────┐
                                                   │
Aba AS-IS Flowchart                                ▼
  └─ InsufficientState                     getProcessDocuments()
       └─ POST /api/.../flowchart/upload-document  │
            └─ documents.extracted_text ───────────┘
                                                   │
                                     runInputValidator(RawInputBundle)
                                           │
                                   ConsolidatedInput
                                           │
                                   runCoherenceValidator()
                                           │
                               coherent → /flowchart/review → ...
```

**Invariante central**: Todo documento processado deve ter seu `extracted_text` salvo em
`documents` antes de chegar ao `input-validator`. Nenhum agente lê arquivos diretamente —
todos consomem apenas texto já persistido no banco.

---

## Camada 1 — Extração (`src/lib/pdf-extract.ts`)

### Funções exportadas

| Função | Entrada | Saída | Quando usar |
|---|---|---|---|
| `extractPdfText(buffer)` | `Buffer` de PDF | `PdfExtractResult` | PDF já em memória |
| `extractFileText(file)` | `File` (PDF ou TXT) | `PdfExtractResult` | Upload de arquivo genérico |
| `extractImageFlowchart(buffer, mimeType, fileName)` | `Buffer` de imagem + MIME | `PdfExtractResult` | PNG/JPG/WEBP com fluxograma |
| `isImageMimeType(mimeType)` | string | boolean | Guard antes de branch de imagem |

### Tipos aceitos

```
PDF   → application/pdf, *.pdf
Texto → text/plain, *.txt
Imagem → image/png, image/jpeg, image/jpg, image/webp, image/gif
```

### Guardrails obrigatórios

- Todas as funções retornam `{ ok, text, error }` — **nunca lançam exceção**.
  Chamadores devem checar `result.ok` antes de usar `result.text`.
- `extractImageFlowchart` usa `gpt-4o` com `detail: "high"` e injeta o marcador
  `[FLUXOGRAMA TRANSCRITO — <fileName>]` no topo da resposta.
  Este marcador é lido por `detectFlowchartFormat` — **não altere o formato sem atualizar ambos**.
- `extractPdfText` usa `pdf-parse@1.1.1` (não atualizar para v2.x — ver aviso abaixo).
- `pdf-parse` deve estar em `serverExternalPackages` no `next.config.ts`.

### Aviso de dependência

`pdf-parse` v2.x depende de `@napi-rs/canvas` (API de browser), que não existe em Node.js.
Manter na versão **1.1.1** pinada em `package.json`. Qualquer atualização requer teste
`ReferenceError: DOMMatrix is not defined` em ambiente Docker.

---

## Camada 2 — Persistência (`src/lib/db/flowchart-queries.ts`)

### `insertDocument`

```typescript
insertDocument({ process_id, file_name, extracted_text, file_url? })
```

- Faz **upsert** por `(process_id, file_name)` — reupar o mesmo arquivo atualiza o conteúdo
  sem duplicar registros.
- Requer o constraint `uq_documents_process_filename` — migration `007_documents_unique_filename.sql`.
- `file_url` é opcional; usa `""` como default para manter compatibilidade com o schema legado.

### Schema relevante

```sql
CREATE TABLE documents (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id   UUID NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  file_name    TEXT NOT NULL,
  file_url     TEXT NOT NULL,       -- legado; pode ser string vazia
  extracted_text TEXT,              -- texto utilizado pelo pipeline
  uploaded_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_documents_process_filename UNIQUE (process_id, file_name)
);
```

---

## Camada 3 — Rotas de upload

### `POST /api/document-analysis` (`src/app/api/document-analysis/route.ts`)

Usada durante a **entrevista / criação do processo**.

**Fluxo**:
1. Recebe `file` (PDF, TXT, PNG, JPG, WEBP) e `process_id` (opcional) via FormData.
2. Extrai texto (pdf-parse para PDF, visão para imagens com tiling se necessário, `.text()` para TXT).
3. Se `process_id` presente → chama `insertDocument` para persistir `extracted_text` **integral**.
   Falha na persistência **não bloqueia** a análise (catch silencioso).
4. Prepara texto via `prepareDocumentContent` (`document-chunking.ts`) quando >40k chars.
5. Envia ao gpt-4o com `buildDocumentAnalysisPrompt()` (`max_tokens: 16384`).
6. Retorna `{ analysis }` com `pre_filled_answers` ou 422 `RESPONSE_TRUNCATED` se truncado.

**Guardrail**: `process_id` é enviado por `DocumentUploader` e `ChatContainer`.
Se um novo componente chamar esta rota sem `process_id`, o texto **não será persistido**
e não estará disponível no pipeline AS-IS. Isso é um bug silencioso — sempre enviar `process_id`.

### `POST /api/processes/[id]/flowchart/upload-document`

Usada na **aba AS-IS Flowchart**. Nota: rota atual também suporta **import visual** via `runImport` — ver [import/overview-and-engine.md](import/overview-and-engine.md).

Para pipeline **semântico** (texto → Agents):
1. Extrai texto e persiste via `insertDocument`
2. Análise em `/flowchart/validate-input`

---

## Camada 4 — Detecção de formato (`src/lib/detect-flowchart-format.ts`)

Ver tabela de formatos e `getFormatInstruction` no conteúdo original — switch exhaustivo obrigatório.

---

## Camada 5 — Agent 1: Input Validator

Fontes: Q11/Q12/Q20, `documents.extracted_text` (chunk 40k/10k), `freeformInputs`.

Output: `ConsolidatedInput` — ver [agents/flowchart-pipeline.md](agents/flowchart-pipeline.md).

---

## Invariantes (não alterar)

1. Marcador `[FLUXOGRAMA TRANSCRITO — ...]`
2. `process_id` no FormData de document-analysis
3. `pdf-parse@1.1.1` pinado
4. `serverExternalPackages: ["pdf-parse"]`
5. Upsert `(process_id, file_name)`
6. LLM via `callJsonAgent` / `callTextAgent` nos agentes

---

## Custos / latência

Transcrição imagem até 8k tokens (tiling se truncar); chunking 40k/10k chars via `document-chunking.ts`; análise document-analysis até 16k tokens. PDD 60 páginas → ~15–25s.
