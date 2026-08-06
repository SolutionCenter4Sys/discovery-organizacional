# Import — Fidelidade e Topologia

**Última revisão:** 2026-06-25  
**Fontes:** `src/lib/import/fidelity/*`

---

### validateTopology(graph)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Validar grafo antes de normalizar |
| Regras | start sem incoming; end sem outgoing; decision out-degree; sem orphans |
| Retorno | `{ ok, errors[], warnings[] }` |
| Erro API | 422 `TOPOLOGY_INVALID` |

Fixtures inválidos: `__fixtures__/invalid-graphs/*.json`

---

### graph-topology.ts / normalize-label.ts

Helpers de comparação e normalização de labels para eval.

---

### compare-fixture.ts

Comparação contra golden curado — testes de regressão.

**Golden de referência:** `__fixtures__/003-negocios-account-plan.golden.json` (≥18 nós, Account Plan). O placeholder `003-negocios-1.golden.json` foi aposentado.

**Assinatura:**

```typescript
compareFixture(
  actual: ImportGraph,
  golden: ImportGraph | GoldenFixture,
  options?: CompareFixtureOptions,
  persistedComments?: Array<{ node_id: string | null }>
): FixtureCompareResult
```

**Métricas:** contagem exata de nós, edge F1 (threshold integração ≥ 0.9), type accuracy, branch labels e **commentCoverage** (`commentCoverageEligible`, `commentCoverageMatches`, `commentCoverageRatio`).

**Cobertura de comentários (FID-02):** quando o golden inclui `meta.annotationsRef[]`, cada ref lista um `nodeLabel` e `minCount`. Com `persistedComments` ausente, a dimensão é pulada (`eligible === 0`, `ratio === 1`). Threshold padrão: `commentCoverageThreshold: 1.0`.

Integration test: `003-negocios-account-plan.integration.test.ts` (E2E com OpenAI + golden, `edgeF1 >= 0.9`).

Harness draft: `GOLDEN_EXTRACT=1` em `extract-golden-draft.runner.test.ts`.

---

### Tipos (`fidelity/types.ts`)

Contratos para métricas de fidelidade topológica (nós, arestas, tipos, commentCoverage).

`GoldenAnnotationRef`: `{ nodeLabel, minCount }` em `GoldenFixtureMeta.annotationsRef`.

---

### Regressão PDF vetorial (4 fixtures Miro)

| Artefato | Função |
|----------|--------|
| `__fixtures__/pdf-vector-regression.manifest.json` | Limites mínimos por PDF (nós, arestas, labels obrigatórios) |
| `__fixtures__/pdfs/README.md` | Onde copiar PDFs (não versionados) |
| `fidelity/resolve-pdf-fixture-path.ts` | Resolve `IMPORT_FIXTURE_PDFS_DIR` ou `__fixtures__/pdfs/` |
| `fidelity/pdf-vector-regression.test.ts` | Vitest — só `extractPdfVectorGraph` (sem API) |

```bash
# Vetor only (CI/local sem OpenAI)
IMPORT_FIXTURE_PDFS_DIR=C:\...\Downloads npm run test:pdf-regression

# Híbrido completo (vetor + vision fallback) — requer OPENAI_API_KEY
npm run regression:pdf-import
```

Relatório JSON: `.planning/reports/pdf-regression/YYYY-MM-DD.json`
