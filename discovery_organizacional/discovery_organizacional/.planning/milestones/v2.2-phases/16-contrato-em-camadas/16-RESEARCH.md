# Phase 16: Contrato em Camadas — Research

**Researched:** 2026-06-25  
**Domain:** Extensão de contrato TypeScript/Zod — `ImportGraph` + `visionGraphLlmSchema`  
**Confidence:** HIGH (código-fonte lido diretamente; requisito LAY-04 verificado em REQUIREMENTS.md)

---

<phase_requirements>

## Phase Requirements

| ID | Descrição | Suporte da Pesquisa |
|----|-----------|---------------------|
| LAY-04 | Contrato `ImportGraph` estendido com `annotations[]` (`text`, `kind`, `attachToNodeId?`, `bbox?`) — backward-compatible com extractors existentes | Todos os 5 critérios de sucesso cobertos pelos padrões identificados nesta pesquisa |

</phase_requirements>

---

## Summary

A Phase 16 é **exclusivamente de contrato** — zero alterações em extractors, normalizer ou API. O objetivo é definir `ImportAnnotation` como novo tipo em `types.ts`, estender `ImportGraph` com `annotations?: ImportAnnotation[]`, e espelhar essa extensão no schema Zod `visionGraphLlmSchema` em `vision-schema.ts`.

O estado atual do código confirma [VERIFIED: file read `src/lib/import/types.ts`]:
- `ImportBBox` já existe como interface reutilizável — `ImportAnnotation.bbox` pode referenciar esse tipo sem duplicação.
- `ImportGraph` já tem campos opcionais (`method?`, `warnings?`) — o padrão de extensão opcional está estabelecido.
- `visionGraphLlmSchema` usa `.nullable()` em campos opcionais do LLM — annotations no schema deve ser `.optional()` (não produzido pela visão em extractors atuais, mas aceitável quando presente).
- Todos os 8 testes de `types.test.ts` passam atualmente [VERIFIED: `npm test src/lib/import/types.test.ts` → 8 passed].
- Nenhum arquivo do projeto menciona `ImportAnnotation` ainda [VERIFIED: grep sem matches].

As phases 17–18 dependem deste contrato: Phase 17 populará `annotations[]` durante extração de PDF; Phase 18 implementará `attach-annotations.ts` para resolver `attachToNodeId` por proximidade espacial [VERIFIED: `.planning/phases/18-normalizer-fidelidade/18-RESEARCH.md`].

**Recomendação primária:** Adicionar `ImportAnnotation` em `types.ts`, estender `ImportGraph`, espelhar em `vision-schema.ts` com `.optional()`, exportar do barrel, e cobrir com testes de parse/round-trip unitários. Nenhum extrator existente precisa mudar.

---

## Architectural Responsibility Map

| Capability | Tier Primário | Tier Secundário | Rationale |
|------------|--------------|-----------------|-----------|
| Definição `ImportAnnotation` | Domínio puro (`src/lib/import/types.ts`) | — | Sem React, sem DB; segue padrão de `ImportNode`, `ImportEdge` |
| Schema Zod `annotationSchema` | Domínio puro (`extractors/vision-schema.ts`) | — | Espelha os tipos TypeScript; usado pelo agente de visão |
| Exportação pública | Barrel (`src/lib/import/index.ts`) | — | Consumidores externos (Phase 17-19) importam via barrel |
| Testes de contrato | Domínio puro (`types.test.ts`, `vision-schema.test.ts`) | — | Validação de parse sem HTTP/DB |

---

## Standard Stack

### Core

| Biblioteca | Versão | Propósito | Por que padrão |
|------------|--------|-----------|----------------|
| TypeScript 5 | `strict: true` (projeto) | Tipos de domínio | Stack do projeto; sem nova dependência |
| Zod | Projeto (alias `./node_modules/zod/index.js` em vitest.config.ts) | Schema de parse strict | Já usado em `vision-schema.ts`; `visionGraphLlmSchema` expande com `.optional()` |
| Vitest 3.2.4 | `npm test` | Testes unitários | Runner atual; 8 testes em `types.test.ts` e 7 em `vision-schema.test.ts` passam hoje |

### Alternativas Consideradas

| Em vez de | Poderia usar | Tradeoff |
|-----------|-------------|----------|
| Estender `ImportGraph` inline | Criar interface separada `AnnotatedImportGraph` | Interface separada quebraria narrowing em fases downstream; extensão inline com `annotations?` é backward-compatible imediato |
| `kind` como string literal union fixo | `kind: string` genérico | Union fixo dá tipagem estática e valida no Zod; custo zero — adicionar novo literal é não-breaking |
| `annotations` no schema Zod como `.nullable()` | `.optional()` | `null` requer que o LLM produza explicitamente `null`; `optional()` permite omissão total — correto para extractors que não produzem anotações |

**Instalação:** Nenhum pacote novo. Zero dependências externas adicionadas.

---

## Package Legitimacy Audit

> Esta fase **não instala pacotes npm**. Auditoria dispensada.

**Packages removed due to slopcheck [SLOP]:** nenhum  
**Packages flagged [SUS]:** nenhum

---

## Architecture Patterns

### Diagrama de Fluxo de Dados (Phase 16 scope)

```text
                   types.ts
                      │
          ┌───────────┴────────────┐
          │                        │
  ImportAnnotation           ImportGraph
  { text, kind,         { nodes, edges, method?,
    attachToNodeId?,      warnings?,
    bbox? }               annotations?: ImportAnnotation[] }
          │
          └──────────────────────────────────────────────────┐
                                                             │
                        vision-schema.ts                     │
                              │                              │
                    visionAnnotationSchema                   │
                (espelha ImportAnnotation em Zod)            │
                              │                              │
                   visionGraphLlmSchema                      │
                 (annotations: z.array(...).optional())      │
                                                             │
Extractors legados (svg, miro, pdf-vision)                   │
→ continuam retornando ImportGraph sem annotations           │
→ compilam sem alteração                                     │
                                                             │
Phase 17+ (Extractor Contextual):                            │
→ popula annotations[] com textos segregados                 ◄┘
→ usa tipos definidos aqui
```

### Estrutura de arquivos afetados

```
src/lib/import/
├── types.ts              ← ALTERAR: + ImportAnnotationKind, + ImportAnnotation, + annotations em ImportGraph
├── index.ts              ← ALTERAR: exportar ImportAnnotation, ImportAnnotationKind
└── extractors/
    └── vision-schema.ts  ← ALTERAR: + visionAnnotationSchema, + annotations em visionGraphLlmSchema
```

### Pattern 1: Extensão opcional backward-compatible em interface existente

**O que é:** Adicionar campo opcional `annotations?` a uma interface TypeScript sem quebrar código existente.

**Quando usar:** Sempre que o consumidor antigo não produz o campo mas o consumidor novo precisa aceitar/produzir.

```typescript
// Source: padrão TypeScript strict — campo opcional em interface
export interface ImportAnnotation {
  text: string;
  kind: ImportAnnotationKind;
  attachToNodeId?: string;
  bbox?: ImportBBox;
}

export interface ImportGraph {
  nodes: ImportNode[];
  edges: ImportEdge[];
  method?: "miro-api" | "svg-parser" | "pdf-text" | "pdf-vector" | "pdf-fusion" | "vision" | "mock";
  warnings?: string[];
  annotations?: ImportAnnotation[]; // ← novo; opcional; não quebra extractors existentes
}
```

**Por que funciona:** TypeScript não exige o campo em construtores de objeto; código que retorna `{ nodes, edges }` continua válido.

### Pattern 2: Schema Zod com campo opcional no topo do objeto

**O que é:** Usar `.optional()` (não `.nullable()`) para campos que podem ser omitidos.

**Quando usar:** Campo que extractors legados simplesmente não enviam — o LLM pode ou não enviar `annotations`.

```typescript
// Source: padrão Zod — optional vs nullable
const visionAnnotationSchema = z.object({
  text: z.string(),
  kind: z.enum(["contextual"]),          // union extensível
  attachToNodeId: z.string().optional(), // pode estar ausente
  bbox: visionBboxSchema.nullable().optional(), // pode ser null OU ausente
});

export const visionGraphLlmSchema = z.object({
  nodes: z.array(visionNodeSchema).min(1),
  edges: z.array(visionEdgeSchema),
  annotations: z.array(visionAnnotationSchema).optional(), // ← novo
});
```

**Por que `bbox` usa `.nullable().optional()`:** Consistência com `visionNodeSchema.bbox` (já é `.nullable()`); permite `null` explícito OU omissão.

### Pattern 3: Union type de `kind` como string literal — extensível por adição

**O que é:** Definir `ImportAnnotationKind` como union type exportado, começando com o mínimo necessário para Phase 16–17.

```typescript
// Source: convenção do projeto — union types em vez de enums TypeScript (CONVENTIONS.md)
export type ImportAnnotationKind =
  | "contextual"; // textos de apoio: bullets, SLAs, responsável, treinamentos (LAY-01)
```

**Por que começar com apenas `"contextual"`:** LAY-01 (Phase 17) só segrega textos de apoio. Adicionar novos kinds nas fases seguintes é non-breaking (union types são aditivos). Não antecipar kinds de Phase 19+ sem requisito explícito.

### Anti-Patterns a Evitar

- **Enum TypeScript para `kind`:** O projeto usa union types de string literals — ver `ImportNodeShape`, `LaneType`, `AutosaveStatus` [VERIFIED: CONVENTIONS.md + codebase].
- **`annotations` como `null` em vez de `undefined`:** Use `.optional()` no Zod e `?` no TypeScript; `null` requer `nullable()` e força o LLM a produzir `null` explicitamente.
- **Modificar extractors existentes:** Phase 16 é contract-only. SVG, Miro e mock não precisam mudar.
- **Criar novo arquivo para `ImportAnnotation`:** O tipo pertence a `types.ts` junto com `ImportGraph` — não crie `annotation-types.ts`.

---

## Don't Hand-Roll

| Problema | Não construir | Usar em vez disso | Por que |
|----------|--------------|------------------|---------|
| Validação de parse do schema | Parser customizado | `visionGraphLlmSchema.parse(data)` (Zod strict) | Zod já está no projeto; `.parse()` lança com mensagens detalhadas |
| Tipo de `bbox` de anotação | Interface duplicada `AnnotationBBox` | `ImportBBox` (já em `types.ts`) | Reutilização; `ImportBBox` já é `{ x, y, width, height }` — idêntico ao necessário |
| Guard de `annotations` presentes | `Array.isArray(graph.annotations)` inline | Acesso opcional `graph.annotations ?? []` | TypeScript `strictNullChecks` + optional chaining cobrem o caso |

---

## Common Pitfalls

### Pitfall 1: Usar `.nullable()` em vez de `.optional()` para `annotations`

**O que dá errado:** Schema aceita `null` mas não omissão — extractors que não retornam o campo falham no parse strict se `null` for requerido.  
**Por que acontece:** Confusão entre "campo ausente" (optional) e "campo presente mas vazio" (nullable).  
**Como evitar:** `annotations: z.array(...).optional()` — o campo pode ser omitido totalmente.  
**Sinal de alerta:** Teste `visionGraphLlmSchema.parse({ nodes: [...], edges: [] })` sem `annotations` lança `ZodError`.

### Pitfall 2: Exportar `ImportAnnotation` apenas de `types.ts` sem re-exportar no barrel

**O que dá errado:** Phase 17 importa de `"@/lib/import"` (barrel) e recebe `Module '"@/lib/import"' has no exported member 'ImportAnnotation'`.  
**Por que acontece:** O barrel `index.ts` é o ponto de acesso público — tipos não-exportados no barrel ficam invisíveis para consumidores externos.  
**Como evitar:** Adicionar `export type { ImportAnnotation, ImportAnnotationKind } from "./types"` em `index.ts`.

### Pitfall 3: Adicionar `annotations` como campo obrigatório em `ImportGraph`

**O que dá errado:** Todos os extractors existentes (svg, miro, pdf-vision, mock) param de compilar — TypeScript exige o campo ausente.  
**Por que acontece:** `annotations: ImportAnnotation[]` sem `?` é requerido pelo TypeScript strict.  
**Como evitar:** Sempre `annotations?: ImportAnnotation[]` (com `?`). Confirmado pela success criteria #3: "Extractors legados continuam compilando sem `annotations`".

### Pitfall 4: Modificar `VisionGraphLlmOutput` sem manter backward-compat do type inference

**O que dá errado:** `VisionGraphLlmOutput = z.infer<typeof visionGraphLlmSchema>` é re-inferred automaticamente com o campo novo — consumidores que desestruturavam o tipo sem `annotations` continuam compilando (campo é optional), mas código que tipava explicitamente `VisionGraphLlmOutput` sem `annotations` pode gerar warning.  
**Como evitar:** Por ser `.optional()`, o tipo inferido inclui `annotations?: ...` — nenhum código existente quebra. Confirmar compilação com `npm run lint` após a alteração.

---

## Code Examples

### Exemplo completo de `ImportAnnotation` + extensão de `ImportGraph`

```typescript
// src/lib/import/types.ts

/** Categorias de anotação contextual extraídas do diagrama visual. */
export type ImportAnnotationKind =
  | "contextual"; // textos de apoio: bullets, SLAs, responsável, treinamentos (LAY-01)

/**
 * Anotação contextual extraída do diagrama — texto que não é nó de fluxo.
 *
 * `attachToNodeId` é preenchido pela Phase 18 (`attach-annotations.ts`)
 * por proximidade espacial. Phase 16 o define como opcional.
 */
export interface ImportAnnotation {
  text: string;
  kind: ImportAnnotationKind;
  /** ID do nó de fluxo mais próximo (resolvido na Phase 18). */
  attachToNodeId?: string;
  /** Bounding box da anotação na fonte (coordenadas da página/frame). */
  bbox?: ImportBBox;
}

// Em ImportGraph — adicionar campo opcional:
export interface ImportGraph {
  nodes: ImportNode[];
  edges: ImportEdge[];
  method?: "miro-api" | "svg-parser" | "pdf-text" | "pdf-vector" | "pdf-fusion" | "vision" | "mock";
  warnings?: string[];
  annotations?: ImportAnnotation[]; // ← Phase 16: camadas contextuais
}
```

### Exemplo de extensão do schema Zod

```typescript
// src/lib/import/extractors/vision-schema.ts

const visionAnnotationSchema = z.object({
  text: z.string().describe("Texto literal da anotação contextual"),
  kind: z.enum(["contextual"]).describe("Categoria: contextual = texto de apoio, não é nó de fluxo"),
  attachToNodeId: z
    .string()
    .optional()
    .describe("ID do nó de fluxo associado (resolvido pelo normalizer, opcional na extração)"),
  bbox: visionBboxSchema.nullable().optional().describe("Coordenadas da anotação na fonte ou null"),
});

/** Saída bruta do LLM — com suporte a anotações contextuais (Phase 16) */
export const visionGraphLlmSchema = z.object({
  nodes: z.array(visionNodeSchema).min(1),
  edges: z.array(visionEdgeSchema),
  annotations: z
    .array(visionAnnotationSchema)
    .optional()
    .describe("Textos contextuais segregados do fluxo principal"),
});
```

### Exemplo de testes esperados

```typescript
// Teste 1: parse sem annotations (backward-compat)
it("aceita schema sem campo annotations (backward-compat)", () => {
  const result = visionGraphLlmSchema.parse({
    nodes: [{ id: "n1", label: "Início", shape: "ellipse", bbox: null }],
    edges: [],
  });
  expect(result.annotations).toBeUndefined();
});

// Teste 2: parse com annotations presentes
it("aceita annotations contextual com bbox null", () => {
  const result = visionGraphLlmSchema.parse({
    nodes: [{ id: "n1", label: "Início", shape: "ellipse", bbox: null }],
    edges: [],
    annotations: [{ text: "SLA: 2 dias úteis", kind: "contextual", bbox: null }],
  });
  expect(result.annotations).toHaveLength(1);
  expect(result.annotations![0].kind).toBe("contextual");
});

// Teste 3: round-trip — parse + access
it("annotations sem attachToNodeId passa parse strict", () => {
  const data = {
    nodes: [{ id: "n1", label: "X", shape: "rectangle", bbox: null }],
    edges: [],
    annotations: [{ text: "Responsável: ORG", kind: "contextual" }],
  };
  expect(() => visionGraphLlmSchema.parse(data)).not.toThrow();
});

// Teste 4: kind inválido rejeita
it("rejeita kind inválido em annotation", () => {
  const data = {
    nodes: [{ id: "n1", label: "X", shape: "rectangle", bbox: null }],
    edges: [],
    annotations: [{ text: "Texto", kind: "invalid-kind" }],
  };
  expect(() => visionGraphLlmSchema.parse(data)).toThrow();
});
```

---

## Validation Architecture

### Test Framework

| Propriedade | Valor |
|-------------|-------|
| Framework | Vitest 3.2.4 |
| Config | `vitest.config.ts` (raiz) — `environment: "node"`, `pool: "forks"` |
| Comando rápido | `npm test -- src/lib/import/types.test.ts src/lib/import/extractors/vision-schema.test.ts` |
| Suite completa | `npm test` |

### Phase Requirements → Test Map

| Req ID | Comportamento | Tipo de Teste | Comando | Arquivo Existe? |
|--------|--------------|---------------|---------|-----------------|
| LAY-04 | `ImportAnnotation` parseável por Zod sem lançar | unit | `npm test -- src/lib/import/extractors/vision-schema.test.ts` | ✅ (expandir) |
| LAY-04 | Schema sem `annotations` continua válido (backward-compat) | unit | idem | ✅ (novo teste) |
| LAY-04 | `annotations` com `kind` inválido rejeita | unit | idem | ✅ (novo teste) |
| LAY-04 | `ImportGraph` typescript compila com `annotations?` sem alterar extractors | compilação | `npm run lint` | ✅ (verificação lint) |
| LAY-04 | `ImportAnnotation` acessível via barrel `@/lib/import` | unit | `npm test -- src/lib/import/types.test.ts` | ✅ (expandir) |

### Sampling Rate

- **Por commit de task:** `npm test -- src/lib/import/types.test.ts src/lib/import/extractors/vision-schema.test.ts`
- **Por merge de wave:** `npm test` (suite completa)
- **Gate de fase:** Suite completa verde antes de `/gsd-verify-work`

### Wave 0 Gaps

- [ ] Novos casos de teste em `vision-schema.test.ts` — 4 testes de parse/round-trip listados em Code Examples acima
- [ ] Novo teste em `types.test.ts` — `ImportAnnotation` importável do módulo

*(Infraestrutura de teste existente cobre os requisitos; apenas casos novos necessários.)*

---

## Security Domain

> Fase exclusivamente de tipos TypeScript/Zod. Nenhuma rota HTTP, nenhum acesso a DB, nenhum input de usuário processado nesta fase.

| Categoria ASVS | Aplica | Controle |
|----------------|--------|---------|
| V5 Input Validation | sim (Zod parse) | `.parse()` Zod é strict por padrão — tipos inválidos lançam `ZodError` |
| Outros (V2, V3, V4, V6) | não | Sem auth, sessão, criptografia nesta fase |

---

## Open Questions (RESOLVED)

1. **`kind` adicional para Phase 17?** — **RESOLVED:** usar apenas `"contextual"` em Phase 16; novos literais podem ser adicionados em Phase 17 sem breaking change (union type aditivo).

2. **`GoldenFixture` exportado de `types.ts`?** — **RESOLVED:** fora do escopo da Phase 16 (tipo vive em `fidelity/types.ts`). Executor verifica `npm test -- src/lib/import/__fixtures__/golden-schema.test.ts` antes da Task 1; se falhar por import path, corrigir path para `../fidelity/types` como limpeza prévia — não re-exportar de `types.ts`.

---

## Environment Availability

> Fase exclusivamente de código/tipos sem dependências externas.

**Step 2.6: SKIPPED** — nenhuma ferramenta, CLI ou serviço externo necessário além de `npm test` e `npm run lint` já disponíveis.

---

## Assumptions Log

| # | Afirmação | Seção | Risco se errado |
|---|-----------|-------|-----------------|
| A1 | `kind: "contextual"` cobre todos os casos de Phase 16–17 sem precisar de sub-tipos agora | Standard Stack / Code Examples | Planner adiciona literal extra em Phase 17 — non-breaking |
| A2 | `golden-schema.test.ts` importa `GoldenFixture` de `fidelity/types.ts` (não de `types.ts`) | Open Questions | Se import path está errado, o teste já falha agora — verificar antes da Task 1 |

---

## Sources

### Primárias (HIGH confidence)

- `src/lib/import/types.ts` [VERIFIED: file read] — contrato atual de `ImportGraph`, `ImportBBox`, `ImportNode`, `ImportEdge`
- `src/lib/import/extractors/vision-schema.ts` [VERIFIED: file read] — padrão de schema Zod existente
- `src/lib/import/index.ts` [VERIFIED: file read] — barrel atual; o que é exportado publicamente
- `src/lib/import/types.test.ts` [VERIFIED: file read + npm test] — 8 testes passando
- `src/lib/import/extractors/vision-schema.test.ts` [VERIFIED: file read] — 7 testes de parse
- `.planning/REQUIREMENTS.md` [VERIFIED: file read] — especificação LAY-04 literal
- `.planning/ROADMAP.md` [VERIFIED: file read] — success criteria Phase 16
- `.planning/phases/18-normalizer-fidelidade/18-RESEARCH.md` [VERIFIED: file read] — confirma dependência do tipo `ImportAnnotation` da Phase 16
- `CONVENTIONS.md` (via AGENTS.md) [VERIFIED: workspace rule] — union types em vez de enums

### Secundárias (MEDIUM confidence)

- `src/lib/import/fidelity/types.ts` [VERIFIED: file read] — `GoldenFixture` existe aqui (não em `types.ts`)
- `vitest.config.ts` [VERIFIED: file read] — alias Zod e environment node confirmados

---

## Metadata

**Breakdown de confiança:**

| Área | Nível | Razão |
|------|-------|-------|
| Tipos TypeScript a adicionar | HIGH | Código-fonte lido; padrões estabelecidos visíveis |
| Schema Zod | HIGH | `vision-schema.ts` lido; `.optional()` vs `.nullable()` verificado |
| Backward compatibility | HIGH | `annotations?` sem `?` quebraria compilação — TypeScript strict detecta |
| `kind` union values | MEDIUM | LAY-04 especifica campos mas não lista literais de `kind`; "contextual" derivado de LAY-01 |

**Research date:** 2026-06-25  
**Valid until:** 2026-07-25 (contratos de tipo são estáveis)

---

## RESEARCH COMPLETE
