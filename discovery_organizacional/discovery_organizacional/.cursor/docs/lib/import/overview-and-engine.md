# Import — Overview e Engine

**Última revisão:** 2026-06-22  
**Fontes:** `src/lib/import/import-engine.ts`, `types.ts`, `detect-format.ts`

Motor unificado de importação visual (PDF/PNG/SVG) e semântica (texto). **Pipeline visual unidirecional:** Extract → `ImportGraph` → `validateTopology` → `graphToReactFlow` → `reactFlowToMermaid` — nunca o inverso no caminho visual.

---

### runImport(input: ImportEngineInput)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Orquestrar detect → extract → validate → normalize |
| Entrada | `{ buffer, mimeType, fileName, aiRunId? }` |
| Saída | `ImportEngineResult` — `visual` ou `semantic` ou erro codificado |

**Lógica:**
1. `detectImportFormat` → pipeline `visual` | `semantic`
2. **Semantic:** retorna `extractedText` (UTF-8) para Agents 1–5
3. **Visual mermaid-text:** `mermaidToReactFlow` direto (exceção legada)
4. **Visual pdf/raster/svg:** extractor → `validateTopology` → `graphToReactFlow` → `buildVisualSuccess` com Mermaid derivado

**Códigos erro:** `EXTRACTION_FAILED`, `UNSUPPORTED_FORMAT`, `TOPOLOGY_INVALID`

---

### persistVisualImport(input)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Nova versão `approved` com `source_type: file` |
| Delegates | `appendFlowchartVersion`, `resolveImportedConsolidated`, `insertDocument`, `promoteProcessToMapped` |
| Arquivo | `persist-visual-import.ts` |

---

### consolidate-imported-flow

`resolveImportedConsolidated` — merge `consolidated_input` pós-import.

---

## Contrato ImportGraph

Ver [normalizer.md](normalizer.md). Tipos em `types.ts`: `ImportNode`, `ImportEdge`, `ImportBBox`, shapes, method.

---

## Rotas

- Preview: `POST .../upload-document` → `runImport` sem persistir grafo
- Apply: `POST .../upload-document/apply` → `persistVisualImport`
- Create: `POST /api/processes/from-import` → inline

Ver [../../api/import-visual.md](../../api/import-visual.md).
