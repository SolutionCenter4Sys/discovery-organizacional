# DB — Export Queries

**Última revisão:** 2026-06-22  
**Fonte:** `src/lib/db/full-export-queries.ts`

---

### getProcessesFullExport(processIds: string[])

| Campo | Detalhe |
|-------|---------|
| Objetivo | Agregar payload completo para XLSX multi-aba |
| Chamadores | `POST /api/processes/full-export`, helpers `export-xlsx/` |
| Retorno | `FullExportPayload` com `generated_at` ISO |

**Tabelas consultadas:**
- `processes`, `scores`, `campaigns`
- `responses`
- `process_flowcharts` (versão ativa)
- `documents`
- `chat_messages` (TO-BE: última msg com `metadata.to_be_analysis`)

**Lógica:**
1. Se `processIds` vazio → payload estruturado vazio
2. `Promise.all` paralelo: processos+scores, respostas, fluxogramas, documentos, contagem versões, análises TO-BE
3. Agrega `responseCounts` e `flowchartVersionCounts` por processo
4. Busca campanhas referenciadas

**Erros:** erros PG propagam para handler.
