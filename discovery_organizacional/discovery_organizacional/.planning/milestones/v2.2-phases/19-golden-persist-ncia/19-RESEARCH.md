# Phase 19: Golden + Persistência — Research

**Pesquisado:** 2026-06-25  
**Domínio:** Regressão golden, extensão de `compare-fixture`, persistência `flow_node_comments` no import, alinhamento `golden-fusion.mjs`  
**Confiança:** HIGH (código-fonte inspecionado diretamente; dependências Phases 16–18 verificadas nos RESEARCHes anteriores)

---

<phase_requirements>

## Phase Requirements

| ID | Descrição | Suporte da Pesquisa |
|----|-----------|---------------------|
| LAY-03 | Comentários associados persistidos em `flow_node_comments` durante import visual | `createFlowComment` disponível; IDs RF == IDs ImportGraph (direto); pontos de integração mapeados em `apply/route.ts` e `from-import/route.ts` |
| UX-01 | `persistVisualImport` persiste comentários junto com versão `approved` | `PersistVisualImportInput` deve receber `annotations?`; fluxo mapeado: `appendFlowchartVersion` → N × `createFlowComment` |
| UX-02 | Warnings listam segregação incompleta (anotação sem nó pai, aresta órfã, multi-page) | Warnings de topologia já existem; adicionar warnings de annotation sem `attachToNodeId` e contar no array de retorno |
| FID-01 | Golden `003-negocios-account-plan.golden.json` com árvore do chat (≥18 nós, ramos Qualif. N/S, 3 prospecções, Gerar proposta?) | Placeholder sintético atual `003-negocios-1.golden.json` tem 5 nós genéricos — precisa curadoria ORG via `GOLDEN_EXTRACT=1` |
| FID-02 | `compare-fixture` estendido: contagem exata + F1 ≥90% + type accuracy 100% + cobertura comentários por nó referência | `FixtureCompareMetrics` e `GoldenFixture` precisam de novos campos; threshold F1 no integration test deve subir de 0.8 para 0.9 |
| FID-03 | Suite de regressão: unitários + integração OpenAI opcional via `GOLDEN_EXTRACT=1` | Harness `extract-golden-draft.runner.test.ts` já existe; integration test `003-negocios-1.integration.test.ts` já existe — atualizar ambos |
| FID-04 | `scripts/golden-fusion.mjs` alinhado ao pipeline de produção e documentado para re-teste ORG | Script standalone diverge do pipeline de produção (`extractGraphFromPdfFusion`) — documentar divergências e adicionar README/cabeçalho |

</phase_requirements>

---

## Summary

A Phase 19 fecha o milestone v2.2 com três entregáveis independentes que podem ser planejados em waves separadas:

**Wave 1 — Golden curado** (FID-01, FID-03): O `003-negocios-1.golden.json` atual é um placeholder sintético de 5 nós genéricos. O golden real do Account Plan PDF (≥18 nós, 3 prospecções, gateway Qualificação N/S, gateway "Gerar proposta?") precisa ser gerado com `GOLDEN_EXTRACT=1` via `extract-golden-draft.runner.test.ts`, revisado pelo analista ORG, e promovido ao nome novo `003-negocios-account-plan.golden.json`. O integration test existente `003-negocios-1.integration.test.ts` e os thresholds devem ser atualizados.

**Wave 2 — Extensão de compare-fixture** (FID-02): `compare-fixture.ts` já mede nós, edge F1, type accuracy e branch labels. Falta dimensão de `commentCoverage` — quais nós referência do golden têm pelo menos uma annotation persistida. `FixtureCompareMetrics` e `GoldenFixture` precisam de campos novos; o format do golden deve incluir `annotationsRef[]` por nó.

**Wave 3 — Persistência de comentários no import** (LAY-03, UX-01, UX-02): `persistVisualImport` não persiste `flow_node_comments` hoje. O caminho é: (1) estender `PersistVisualImportInput` com `annotations?: ImportAnnotation[]`; (2) após `appendFlowchartVersion`, chamar `createFlowComment` para cada annotation com `attachToNodeId`; (3) atualizar as duas rotas que chamam `persistVisualImport` (`apply/route.ts` e `from-import/route.ts`) para passar as annotations do `importGraph`. Achado crítico: `graphToReactFlow` usa `node.id` como `id` do nó RF — **IDs do ImportGraph e do ReactFlow são idênticos** (linha 82 de `graph-to-reactflow.ts`), eliminando a necessidade de mapeamento separado.

**Wave 4 — Alinhamento golden-fusion.mjs** (FID-04): O script standalone possui pipeline próprio divergente de `extractGraphFromPdfFusion`. A estratégia mais pragmática é documentar as divergências com comentários no cabeçalho e adicionar `scripts/golden-fusion-README.md` instruindo a equipe ORG sobre quando usar cada ferramenta.

**Recomendação primária:** Sequenciar em 4 planos de baixo risco — golden curado → compare-fixture extension → persistência → harness doc. Waves 1 e 4 são independentes de Phases 16–18; waves 2–3 dependem de `ImportAnnotation` + `annotations[]` disponíveis.

---

## Architectural Responsibility Map

| Capability | Tier Primário | Tier Secundário | Rationale |
|------------|--------------|-----------------|-----------|
| Golden fixture (curadoria) | Domínio puro (`__fixtures__/`) | Script (`extract-golden-draft.runner.test.ts`) | JSON estático commitado; script gera draft, humano revisa |
| compare-fixture comentários | Domínio puro (`fidelity/compare-fixture.ts`) | — | Cálculo de cobertura = domínio puro; sem HTTP/DB |
| persistVisualImport + comments | API + DB (`persist-visual-import.ts`, `flow-comments-queries.ts`) | Rotas (`apply/route.ts`, `from-import/route.ts`) | I/O de banco; chamado pelas rotas após validação |
| Mapeamento annotation → comment | Domínio puro (helper em `persist-visual-import.ts`) | — | Conversão `ImportAnnotation.kind` → `CommentType`; lógica pura |
| golden-fusion.mjs documentação | Script (`scripts/`) | — | Standalone Node; não usa Next.js |
| Warnings UX-02 | API (`persist-visual-import.ts` retorno) | Rotas (propagam ao cliente) | Gerados no persist, consumidos pelas rotas |

---

## Standard Stack

### Core

| Biblioteca | Versão | Propósito | Por que padrão |
|------------|--------|-----------|----------------|
| TypeScript 5 | projeto (`strict: true`) | Todos os módulos | Stack do projeto; sem nova dependência |
| Vitest 3.2.4 | `npm test` | Testes unitários e integração | Runner atual; `003-negocios-1.integration.test.ts` já existe |
| `pg` (pool) | ^8.20.0 | `createFlowComment` | `flow-comments-queries.ts` já implementado |
| `createFlowComment` | in-repo | Persistência de comentários | `src/lib/db/flow-comments-queries.ts`; tabela `flow_node_comments` existe (migration 010) |
| `ImportAnnotation` | Phase 16 in-repo | Contrato annotation→comment | Definido na Phase 16; kind mapeado para CommentType |

### Sem novas dependências externas

Esta fase é **exclusivamente brownfield** — zero pacotes npm novos. Todo o código necessário já existe ou será criado como extensão dos módulos existentes.

---

## Package Legitimacy Audit

> Esta fase **não instala pacotes npm**. Auditoria dispensada.

---

## Architecture Patterns

### Diagrama de Fluxo — Wave 3 (Persistência)

```text
[API route: apply/route.ts ou from-import/route.ts]
        │
        │  body.importGraph.annotations?: ImportAnnotation[]
        ▼
[persistVisualImport(input + annotations)]
        │
        ├─► appendFlowchartVersion(...)  ──► flowchart.id (UUID)
        │
        └─► para cada annotation com attachToNodeId:
               createFlowComment({
                 flowchart_id: flowchart.id,
                 node_id: annotation.attachToNodeId,   // == importNodeId == rfNodeId
                 text: annotation.text,
                 type: mapKindToCommentType(annotation.kind),
                 source: "ai-generated",
                 author_id: null,
               })
        │
        └─► warnings: anotações sem attachToNodeId → "Anotação sem nó pai: ..."
```

### Diagrama de Fluxo — Wave 1 (Golden)

```text
GOLDEN_EXTRACT=1 IMPORT_FIXTURE_PDF_PATH=.../003\ Negócios\ 1.pdf npm test
        │
        ▼
[extract-golden-draft.runner.test.ts]
        │  usa extractGraphFromPdf (produção)
        ▼
003-negocios-1.draft.json
        │
        │  revisão manual ORG
        ▼
003-negocios-account-plan.golden.json  (commitado, ≥18 nós)
```

### Pattern 1: Mapeamento ImportAnnotationKind → CommentType

**O que é:** Função pura que converte `kind` da annotation (Phase 16) para `CommentType` do banco.

```typescript
// helper em persist-visual-import.ts
function mapAnnotationKindToCommentType(
  kind: string
): CommentType | null {
  switch (kind) {
    case "sla":         return "sla";
    case "rule":        return "regra_de_negocio";
    case "exception":   return "excecao";
    case "contextual":
    default:            return "nota";
  }
}
```

**Por que:** `flow_node_comments.type` é `CHECK (type IN ('nota','regra_de_negocio','sla','excecao','pergunta'))` [VERIFIED: migration 010]. `ImportAnnotationKind` da Phase 16 usa `"contextual"` como base — `"nota"` é o mapeamento seguro para qualquer kind não reconhecido.

### Pattern 2: Extensão de GoldenFixture com annotationsRef

**O que é:** Campo opcional no golden que lista quais `importNodeId` devem ter ao menos uma annotation.

```typescript
// em fidelity/types.ts
export interface GoldenAnnotationRef {
  nodeLabel: string;     // label normalizado do nó referência
  minCount: number;      // mínimo de comentários esperados (default 1)
}

export interface GoldenFixtureMeta {
  version: 1;
  sourceFile: "003 Negócios 1.pdf" | string;
  flowName?: string;
  curatedAt: string;
  curatedBy?: string;
  notes?: string;
  annotationsRef?: GoldenAnnotationRef[];  // ← novo campo opcional
}
```

**Por que:** Permite que `compareFixture` receba os comentários persistidos e meça cobertura sem alterar o formato básico do `ImportGraph`.

### Pattern 3: commentCoverage em FixtureCompareMetrics

**O que é:** Métricas novas adicionadas a `FixtureCompareMetrics` para FID-02.

```typescript
// novos campos em FixtureCompareMetrics (fidelity/types.ts)
commentCoverageEligible: number;  // nós com annotationsRef no golden
commentCoverageMatches: number;   // desses, quantos têm ≥1 comment persistido
commentCoverageRatio: number;     // matches / eligible (1.0 se eligible=0)
```

**Assinatura nova de compareFixture:**

```typescript
export function compareFixture(
  actual: ImportGraph,
  golden: ImportGraph | GoldenFixture,
  options?: CompareFixtureOptions,
  persistedComments?: Array<{ node_id: string | null }>  // ← opcional
): FixtureCompareResult
```

**Por que:** `persistedComments` é opcional — quando ausente, `commentCoverageEligible = 0` e a dimensão é pulada (backward-compatible).

### Pattern 4: Extensão PersistVisualImportInput

```typescript
// em persist-visual-import.ts
export interface PersistVisualImportInput {
  processId: string;
  userId: string;
  json: ReactFlowJson;
  mermaid: string;
  warnings: string[];
  fileName: string;
  mimeType: string;
  method: NonNullable<ImportGraph["method"]>;
  layoutSource: LayoutSource;
  bboxCoverage: number;
  importMeta?: { ai_run_id: string };
  annotations?: ImportAnnotation[];  // ← novo campo opcional (Phase 16/17/18)
}
```

### Anti-padrões a evitar

- **Mapeamento de IDs desnecessário:** `graphToReactFlow` usa `node.id` do `ImportGraph` diretamente como `id` do nó RF (linha 82 de `graph-to-reactflow.ts`) [VERIFIED: file read]. Não criar mapeamento intermediário.
- **Criar tabela nova:** `flow_node_comments` existe desde migration 010; não criar `import_annotations` separada.
- **Modificar golden sintético no lugar:** Criar novo arquivo `003-negocios-account-plan.golden.json`; o placeholder `003-negocios-1.golden.json` pode ser mantido ou substituído — decidir na curadoria.
- **Threshold F1 congelado em 0.8:** Integration test usa `edgeF1 >= 0.8`; FID-02 exige `>= 0.9` — atualizar junto com o golden curado, não separado.
- **persistVisualImport chamado de forma diferente em rotas:** `apply/route.ts` usa preview+apply, `from-import/route.ts` usa direto — ambas devem passar `annotations` quando disponível via `body.importGraph.annotations`.

---

## Don't Hand-Roll

| Problema | Não construir | Usar em vez disso | Por quê |
|----------|---------------|-------------------|---------|
| Persistência de comentários | Tabela `import_annotations` nova | `createFlowComment` em `flow-comments-queries.ts` | Tabela e função já existem; UI de comentários já consumia a mesma tabela |
| Mapeamento importNodeId → rfNodeId | Índice separado | Usar diretamente — IDs são iguais | `graph-to-reactflow.ts` usa `node.id` do ImportGraph como id do nó RF [VERIFIED] |
| Runner E2E para golden | Script ad hoc | `extract-golden-draft.runner.test.ts` (já existe) | Vitest gerencia setup, teardown e timeout de 120s |
| Cálculo F1 | Reimplementar | `computeEdgeF1` já exportado de `compare-fixture.ts` | Reutilizar função existente |

---

## Runtime State Inventory

> Não se aplica — fase não é rename/refactor/migration de nomes.

---

## Common Pitfalls

### Pitfall 1: `node_id` em `flow_node_comments` referencia ID errado

**O que vai errado:** Se o desenvolvedor assumir que `attachToNodeId` da annotation é o ID do nó do `ImportGraph` mas `flow_node_comments.node_id` guarda IDs do `ReactFlowNode`, os comentários persistem mas não associam ao card correto — nenhum erro em runtime, bug silencioso.

**Por que acontece:** Confusão entre dois domínios de ID. Em sistemas com mapeamento ID, o `rfNodeId` poderia divergir do `importNodeId`.

**Como evitar:** Verificado no código [VERIFIED: `graph-to-reactflow.ts` linha 82]: `id: node.id` — o nó RF herda diretamente o ID do `ImportNode`. Nenhum mapeamento necessário. Documentar este invariante com comentário no `persist-visual-import.ts`.

**Sinais de alerta:** `flow_node_comments` com `node_id` que não aparece em `reactflow_json.nodes[].id`; popover de comentário não abre no card.

### Pitfall 2: Golden placeholder substituído sem curadoria ORG

**O que vai errado:** Gerar o draft com `GOLDEN_EXTRACT=1`, promover automaticamente sem revisão humana. O golden vira uma "regressão que sempre passa" — testa se a extração é igual ao que ela mesma gerou, não se é igual ao diagrama real.

**Por que acontece:** Pressão de tempo + runner que escreve o arquivo automaticamente.

**Como evitar:** O harness `extract-golden-draft.runner.test.ts` escreve `.draft.json` — promoção manual para `.golden.json` é passo humano obrigatório. Documentar no README do script.

### Pitfall 3: Threshold F1 atualizado sem golden real

**O que vai errado:** Subir threshold de 0.8 para 0.9 no integration test antes de ter golden curado com ≥18 nós reais. O teste falha no CI mas ninguém sabe se é o threshold errado ou o extrator ruim.

**Por que acontece:** Golden e threshold são alterados em commits separados.

**Como evitar:** Atualizar golden E threshold no mesmo commit/plano. O integration test `003-negocios-1.integration.test.ts` deve ser atualizado para referenciar `003-negocios-account-plan.golden.json` ao mesmo tempo.

### Pitfall 4: Annotations Wave 3 sem Phases 16–18 concluídas

**O que vai errado:** `persistVisualImport` recebe `annotations?: ImportAnnotation[]` mas `ImportAnnotation` ainda não existe (Phase 16 pendente), ou as annotations nunca são populadas no `ImportGraph` (Phase 17 pendente), ou `attachToNodeId` é sempre `undefined` (Phase 18 pendente).

**Por que acontece:** Phase 19 está sequencialmente após 16–18 mas podem ser desenvolvidas em paralelo parcialmente.

**Como evitar:** Wave 3 (persistência) deve aguardar Phase 18 completa. Waves 1, 2 e 4 podem ser executadas independentemente. Planejar 4 planos, não 1 bloco monolítico.

### Pitfall 5: compare-fixture `commentCoverage` sem persistedComments

**O que vai errado:** Estender `compareFixture` para receber `persistedComments` mas esquecer de passar esse parâmetro no integration test — `commentCoverageEligible === 0` sempre, métrica inútil.

**Por que acontece:** Assinatura opcionalmente extendida não força o chamador a fornecer os dados.

**Como evitar:** No integration test E2E (que tem DB), fazer `listFlowComments(flowchart.id)` após importar e passar para `compareFixture`. Adicionar `it("cobertura de comentários > 0")` separado que valida que o banco tem registros.

---

## Inspeção do Código Existente — Achados Críticos

### 1. IDs ReactFlow == IDs ImportGraph

**Arquivo:** `src/lib/import/normalize/graph-to-reactflow.ts` linha 82  
**Código:** `id: node.id` (nó RF recebe o mesmo `id` do `ImportNode`)  
**Impacto FID:** Simplifica Wave 3 — `annotation.attachToNodeId` pode ser usado diretamente como `flow_node_comments.node_id` sem mapeamento intermediário.

### 2. Golden atual é placeholder sintético

**Arquivo:** `src/lib/import/__fixtures__/003-negocios-1.golden.json`  
**Estado:** 5 nós genéricos (`Início`, `Aprovado?`, `Condição`, `Nota de contexto`, `Fim`); `curatedBy: "ORG-synthetic"`, `notes: "Placeholder sintético — substituir após curadoria ORG"`  
**Impacto FID-01:** Todo o trabalho de golden é novo; o arquivo placeholder não serve como base. Gerar novo draft via `extract-golden-draft.runner.test.ts`.

### 3. Integration test threshold está em 0.8 (não 0.9)

**Arquivo:** `src/lib/import/fidelity/003-negocios-1.integration.test.ts` linha 50  
**Código:** `expect(fidelity.metrics.edgeF1).toBeGreaterThanOrEqual(0.8)`  
**Impacto FID-02:** FID-02 exige ≥90% (0.9); threshold deve ser atualizado junto com o golden curado.

### 4. extract-golden-draft.runner.test.ts só escreve `.draft.json`

**Arquivo:** `src/lib/import/fidelity/extract-golden-draft.runner.test.ts`  
**Mecanismo:** `GOLDEN_EXTRACT=1` ativa o describe; escreve em `__fixtures__/003-negocios-1.draft.json`; requer revisão manual para promover.  
**Impacto FID-03:** Harness funcional, apenas precisa ser documentado no README.

### 5. extract-golden-fixture.mjs é stub incompleto

**Arquivo:** `scripts/extract-golden-fixture.mjs`  
**Estado:** Apenas valida variáveis de ambiente e imprime instrução para usar o runner Vitest. Não faz extração própria.  
**Impacto FID-04:** Não alinhar a `golden-fusion.mjs` com este stub; o script real de fusão é `scripts/golden-fusion.mjs`.

### 6. golden-fusion.mjs diverge do pipeline de produção

**Arquivo:** `scripts/golden-fusion.mjs`  
**Divergências identificadas:**  
- Pipeline próprio (rasterize → strips → visionExtract → mergeStripGraphs → fuse) — **não usa** `extractGraphFromPdfFusion` de `src/lib/import/extractors/pdf-fusion.ts`
- Saída em `.planning/golden-output.json` (não em `__fixtures__/`)
- Sem suporte a `annotations[]` (ainda não há Phase 17)
- Sem integração com `validate-topology` (roda limpeza própria)
- Usa `pdf-to-img` para rasterização; produção usa mesma lib via `pdf-hybrid.ts` [OK]
**Impacto FID-04:** Para alinhamento mínimo: (a) documentar divergências no cabeçalho do script; (b) adicionar linha de saída opcional para `__fixtures__/003-negocios-account-plan.draft.json`; (c) criar `scripts/golden-fusion-README.md`.

### 7. PersistVisualImportInput ainda sem annotations

**Arquivo:** `src/lib/import/persist-visual-import.ts`  
**Estado atual:** Interface `PersistVisualImportInput` sem campo `annotations`. Fluxo: `getCurrentFlowchart` → `resolveImportedConsolidated` → `appendFlowchartVersion` → `promoteProcessToMapped` → `insertDocument`. Nenhuma chamada a `createFlowComment`.  
**Impacto UX-01/LAY-03:** Adicionar: `annotations?: ImportAnnotation[]` ao input; N × `createFlowComment` após `appendFlowchartVersion`; warnings para annotations sem `attachToNodeId`.

### 8. Duas rotas chamam persistVisualImport

**Rotas:** `apply/route.ts` (preview+apply) e `from-import/route.ts` (direto)  
**Estado:** Ambas chamam `persistVisualImport` sem passar annotations. `apply/route.ts` tem `body.importGraph` disponível; `from-import/route.ts` tem `result.importGraph` disponível (via `VisualImportEngineSuccess.importGraph?`).  
**Impacto UX-01:** Atualizar ambas as rotas. Atenção: `VisualImportEngineSuccess.importGraph` é `optional` — verificar se a Phase 17 o torna obrigatório ou deixar o `?.annotations` como fallback.

---

## Mapeamento annotation.kind → CommentType

| ImportAnnotationKind (Phase 16) | CommentType (banco) | Justificativa |
|---------------------------------|---------------------|---------------|
| `"contextual"` | `"nota"` | Textos descritivos genéricos |
| `"sla"` | `"sla"` | Direto — SLA é tipo explícito |
| `"rule"` | `"regra_de_negocio"` | Regras de negócio extraídas |
| `"exception"` | `"excecao"` | Exceções de fluxo |
| Qualquer outro | `"nota"` | Fallback seguro — sem erro |

*[ASSUMED: Phase 16 define `ImportAnnotationKind` com ao menos "contextual"; o mapeamento exato depende do contrato final da Phase 16. Verificar após Phase 16 disponível.]*

---

## Validation Architecture

### Test Framework

| Propriedade | Valor |
|-------------|-------|
| Framework | Vitest 3.2.4 |
| Config file | `vitest.config.ts` |
| Comando rápido | `npm test src/lib/import/fidelity/` |
| Suite completa | `npm test` |
| E2E com PDF real | `IMPORT_FIXTURE_PDF_PATH=... OPENAI_API_KEY=... npm test` |
| Golden extract | `GOLDEN_EXTRACT=1 IMPORT_FIXTURE_PDF_PATH=... OPENAI_API_KEY=... npm test src/lib/import/fidelity/extract-golden-draft.runner.test.ts` |

### Mapeamento Requisito → Teste

| ID | Comportamento | Tipo | Arquivo de teste |
|----|---------------|------|-----------------|
| FID-01 | Golden ≥18 nós, estrutura correta | Unitário (JSON schema) | `golden-schema.test.ts` (existente) — atualizar asserção de contagem |
| FID-02 | compare-fixture mede comment coverage | Unitário | `compare-fixture.test.ts` (existente) — adicionar casos com `persistedComments` |
| FID-02 | F1 ≥ 0.9 no integration test | Integração E2E | `003-negocios-1.integration.test.ts` — atualizar threshold |
| FID-03 | Draft extract escreve arquivo | Integração (GOLDEN_EXTRACT=1) | `extract-golden-draft.runner.test.ts` (existente) |
| LAY-03 / UX-01 | persist persiste comments no banco | Unitário (mock DB) | `persist-visual-import.test.ts` (existente) — adicionar test com annotations |
| UX-02 | Warnings incluem annotation sem pai | Unitário | `persist-visual-import.test.ts` — adicionar caso com annotation sem `attachToNodeId` |

### Wave 0 Gaps

- [ ] `compare-fixture.test.ts` — adicionar testes com `persistedComments` (cobertura FID-02)
- [ ] `persist-visual-import.test.ts` — verificar se tem mock de `createFlowComment`; adicionar se ausente
- [ ] `golden-schema.test.ts` — atualizar validação de contagem de nós quando golden for promovido

---

## Ambiente (Environment Availability)

| Dependência | Necessário para | Disponível | Versão | Fallback |
|-------------|-----------------|------------|--------|----------|
| OPENAI_API_KEY | E2E integration test (FID-01/03) | Condicional | — | `describe.skipIf` já implementado — CI ignora sem chave |
| IMPORT_FIXTURE_PDF_PATH | E2E integration test | Condicional | — | `describe.skipIf` já implementado |
| PostgreSQL / pool | persistVisualImport (LAY-03) | ✓ (dev/prod) | — | Mock via `vi.mock` nos unitários |
| Python (PyMuPDF) | golden-fusion.mjs spans | ✓ | — | Script continua sem spans (fusão só por visão) |
| pdf-to-img | golden-fusion.mjs rasterize | ✓ (package.json) | — | — |

**Sem blockers:** Todas as dependências externas têm fallback ou são opcionais.

---

## Restrições do Projeto (.cursor/rules/)

| Diretiva | Origem | Impacto na Fase 19 |
|----------|--------|--------------------|
| Pipeline visual unidirecional: proibido `mermaidToReactFlow` no caminho visual | `import-engine-context.mdc` | Não relevante — Phase 19 não muda pipeline de extração |
| Queries via `pg` pool; nunca SDK Supabase | `database-stack.mdc` | `createFlowComment` já usa `pool.query` — conforme |
| `reactflow_json` canônico; `mermaid_definition` derivado | `flowchart-asis.mdc` | persistVisualImport já salva `reactflow_json`; sem mudança |
| Comentários de negócio em português; identificadores em inglês | `CONVENTIONS.md` | Warnings em português; nomes de campos em inglês |
| Testes Vitest co-localizados; `vi.mock` antes de imports | `CONVENTIONS.md` | Seguir padrão em `persist-visual-import.test.ts` |
| Ao alterar contratos públicos, atualizar `.cursor/docs/lib/import/` | `product-context.mdc` | Atualizar `fidelity.md` quando golden for promovido + compare-fixture estendido |
| Auth em rotas protegidas via `requireAuth` | Convenções | Rotas `apply` e `from-import` já têm `requireAuth` — não remover |
| `INSERT` parametrizado com `$1, $2`; nunca concatenar | `database-stack.mdc` | `createFlowComment` já usa parametrizado [VERIFIED: `flow-comments-queries.ts`] |

---

## Open Questions (RESOLVED)

1. **Nome do golden curado**
   - O ROADMAP diz `003-negocios-account-plan.golden.json` (nome novo)
   - O arquivo atual é `003-negocios-1.golden.json` (placeholder sintético)
   - Recomendação: criar novo arquivo `003-negocios-account-plan.golden.json`; manter `003-negocios-1.golden.json` ou deletar — decidir no plano 19-01.

2. **`ImportAnnotationKind` exato da Phase 16**
   - O research da Phase 16 sugere começar com `"contextual"` e schema Zod `z.enum(["contextual"])`
   - O mapeamento acima usa "contextual" → "nota", "sla" → "sla", etc.
   - Se a Phase 16 definir kinds diferentes, atualizar a tabela de mapeamento antes da Wave 3.

3. **`VisualImportEngineSuccess.importGraph` é opcional**
   - Atualmente `importGraph?: ImportGraph` — pode ser `undefined` mesmo com pipeline visual
   - Para Wave 3: confirmar com Phase 17 se `importGraph` sempre estará presente no resultado visual com annotations

4. **F1 threshold no integration test: 0.9 ou relativo ao golden curado?**
   - FID-02 especifica "≥90%". Mas o threshold depende de quantas arestas o golden curado tem.
   - Se o golden curado for muito rico, 0.9 pode ser difícil de atingir em primeira execução.
   - Recomendação: manter 0.9 como meta, mas medir contra o golden real antes de fixar.

---

## Assumptions Log

| # | Afirmação | Seção | Risco se errado |
|---|-----------|-------|-----------------|
| A1 | `ImportAnnotationKind` da Phase 16 inclui ao menos "contextual" como valor base | Mapeamento kind → CommentType | Mapeamento precisa ser revisado — baixo risco (fallback "nota" é seguro) |
| A2 | Phase 17 popula `annotations[]` e Phase 18 resolve `attachToNodeId` antes da Wave 3 | Wave 3 dependências | Wave 3 não pode ser executada sem essas fases — planejar gatilho explícito |
| A3 | `VisualImportEngineSuccess.importGraph` estará populado com `annotations[]` quando Phase 17 estiver completa | Wave 3 rotas | Se `importGraph` continuar opcional, adicionar guard `result.importGraph?.annotations ?? []` |

---

## Sources

### Primárias (HIGH confidence — código lido diretamente)

- `src/lib/import/persist-visual-import.ts` — fluxo atual sem comentários
- `src/lib/import/fidelity/compare-fixture.ts` — métricas existentes; sem comment coverage
- `src/lib/import/fidelity/types.ts` — `FixtureCompareMetrics`, `GoldenFixture`, `GoldenFixtureMeta`
- `src/lib/db/flow-comments-queries.ts` — `createFlowComment` disponível
- `src/lib/import/normalize/graph-to-reactflow.ts` linha 82 — `id: node.id` (IDs iguais)
- `src/lib/import/__fixtures__/003-negocios-1.golden.json` — placeholder sintético, 5 nós
- `src/lib/import/fidelity/003-negocios-1.integration.test.ts` — threshold 0.8 atual
- `src/lib/import/fidelity/extract-golden-draft.runner.test.ts` — harness GOLDEN_EXTRACT=1
- `scripts/golden-fusion.mjs` — pipeline standalone com divergências
- `scripts/extract-golden-fixture.mjs` — stub que apenas imprime instrução
- `src/app/api/processes/[id]/flowchart/upload-document/apply/route.ts` — rota apply
- `src/app/api/processes/from-import/route.ts` — rota from-import
- `db/migrations/010_flowchart_react_flow.sql` — schema `flow_node_comments`
- `.planning/REQUIREMENTS.md` — LAY-03, UX-01, UX-02, FID-01–04
- `.planning/ROADMAP.md` — Phase 19 success criteria
- `.planning/phases/16-contrato-em-camadas/16-RESEARCH.md` — `ImportAnnotation` design
- `.planning/phases/17-extractor-contextual/17-RESEARCH.md` — pipeline annotations
- `.planning/phases/18-normalizer-fidelidade/18-RESEARCH.md` — LAY-02 attach-annotations

### Secundárias (MEDIUM confidence)

- `src/types/flowchart.ts` — `CommentType`, `FlowNodeComment`, `SourceAttribution`
- `.cursor/docs/lib/import/fidelity.md` — documentação existente do módulo

---

## Metadata

**Breakdown de confiança:**
- Golden fixture / harness: HIGH — código existente lido, apenas curadoria pendente
- Persistência comments: HIGH — `createFlowComment` lido; IDs confirmados iguais
- compare-fixture extension: HIGH — métricas existentes claras; extensão incremental
- golden-fusion alinhamento: HIGH — script standalone lido; divergências identificadas
- Wave 3 annotations (depende Phases 16–18): MEDIUM — contrato final ainda não commitado

**Data da pesquisa:** 2026-06-25  
**Válido até:** 2026-07-15 (estável — nenhuma lib externa nova; apenas brownfield TypeScript)
