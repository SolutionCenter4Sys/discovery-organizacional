---
spike: 005
name: layered-bpmn-import
type: standard
validates: "Given PDF Miro denso com faixas e textos laterais, when extractor em camadas roda, then fluxo principal + lanes + anotações ficam separados e persistíveis"
verdict: PARTIAL
related: [004, 003]
tags: [vision, lanes, annotations, gap-analysis, bpmn]
---

# Spike 005: Import em camadas (fluxo + faixas + textos)

## O que o usuário viu no chat “perfeito”

O chat compartilhado ([explicao-de-fluxo-bpmn](https://cursor.com/dashboard/shared-chats?shareId=explicao-de-fluxo-bpmn-wPQYvXHUrlna)) não usou o **motor de importação do Orchestra**. Foi um modo **interpretativo**:

1. Modelo lê o PDF/imagem **inteiro** (sem filtrar “ruído”).
2. Responde em **linguagem natural** — cada ação, texto do card, contexto BPMN.
3. Não precisa produzir `ImportGraph` nem posicionar nós no React Flow.

Evidência no repositório: relatório vision do spike 004 em `003 Negócios 1.pdf` extraiu **12 nós** com bboxes **216×98 px** e labels como *"Relacionamento com as áreas envolvidas"* — layout preservável e legível. O vetor atual extrai **faixas de texto ~16×6 px** no mesmo arquivo.

| Caminho | O que entrega | Faixas | Textos laterais | Layout canvas |
|---------|---------------|--------|-----------------|---------------|
| Chat interpretativo | Explicação + texto completo | Sim (na narrativa) | Sim | N/A |
| Vision (spike 004) | ImportGraph estrutural | Não explícito | Parcial (vira label de nó) | Bom (bbox grande) |
| PDF vetorial (prod. atual) | ImportGraph mínimo | Não | **Descartado** (requisito spike 001–004) | Dagre (bbox micro) |

## Por que NÃO implementamos “aquela solução” no produto

Não foi incapacidade técnica isolada — foram **decisões explícitas** do milestone + trade-offs:

### 1. Requisito gravado no MANIFEST (spikes 001–004)

> *"Ignorar ruído visual — comentários, caixas de texto solatas, notas adesivas... **não entram no grafo**."*

O motor vetorial foi desenhado para **filtrar** exatamente o que o usuário agora quer **guardar** (textos de apoio, legendas, blocos laterais).

### 2. Vetor-primeiro para custo e determinismo

- Vetor: ~200 ms, sem API, testável em CI.
- Vision: ~60–120 s, tokens, flaky em PDFs densos (Solution Center).
- Confiança PDF foi **afrouxada** para **evitar** fallback vision — o oposto do chat “perfeito”.

### 3. Contrato `ImportGraph` incompleto para camadas

Hoje só existe:

```ts
{ nodes, edges, method?, warnings? }
```

Não há:

- `lanes[]` / swimlanes
- `annotations[]` (textos soltos, comentários, RESPONSÁVEL/CATÁLOGO)
- vínculo nó → lane ou nó → comentários

O editor **tem** `flow_lanes` e `flow_node_comments` no banco — mas o **import visual não popula**.

### 4. Prompt vision atual é anti-narrativa

`vision-prompts.ts` manda o modelo **não** descrever o processo em prosa e **não** listar metadados laterais — só shapes + setas. O chat “perfeito” fazia o contrário.

### 5. PDF Skia não separa “card” de “linha de texto”

Paths preenchidos no PDF são **faixas de texto**, não retângulos de card. Por isso o layout embolou até forçarmos dagre. Vision “vê” o card inteiro na imagem rasterizada.

## O que mudar para ficar igual ao chat (com adaptações)

### Arquitetura proposta: **import em 3 camadas**

```text
PDF/PNG
  ├─ Camada A — Fluxo executável (nós + arestas)     → canvas React Flow
  ├─ Camada B — Faixas / swimlanes                   → flow_lanes + parentId nos nós
  └─ Camada C — Textos não-fluxo                     → flow_node_comments ou tabela annotations
```

### Abordagens (comparação)

| # | Abordagem | Prós | Contras | Quando usar |
|---|-----------|------|---------|-------------|
| **A** | Vision enriquecida (1 passagem, schema estendido) | Próximo do chat; bboxes bons | Custo; schema + prompt novos | PDF denso, UAT “igual Miro” |
| **B** | Vision fluxo + vetor textos (2 passagens) | Textos determinísticos | Orquestração complexa | Híbrido custo/qualidade |
| **C** | Vetor + cluster texto + heurística lane por faixa Y | Barato | Lanes frágeis; cards ainda micro | Só se vision inviável |

**Recomendação spike:** **A** para paridade com o chat; manter vetor como fast-path quando confiança alta **e** bbox não-micro.

### Extensão mínima de contrato (rascunho)

```ts
interface ImportLane {
  id: string;
  label: string;
  bbox?: ImportBBox;
  order?: number;
}

interface ImportAnnotation {
  id: string;
  text: string;
  bbox?: ImportBBox;
  kind: "comment" | "legend" | "metadata" | "sticky";
  attachToNodeId?: string; // opcional
}

interface ImportGraph {
  nodes: ImportNode[];
  edges: ImportEdge[];
  lanes?: ImportLane[];
  annotations?: ImportAnnotation[];
  // ...
}
```

Persistência sugerida:

- **Lanes** → `flow_lanes` existente
- **Annotations** → `flow_node_comments` quando `attachToNodeId`; senão JSON em `process_flowcharts` metadata ou nova coluna `import_artifacts`

## Investigation Trail

1. Usuário reportou canvas embolado → causa: bbox micro + `layoutSource: preserved` → corrigido com dagre (perde layout Miro).
2. Usuário comparou com chat BPMN → chat é interpretativo; produto é estrutural vetor-first.
3. Spike 004 provou vision com bboxes ~200px e labels corretos no mesmo PDF.
4. Requisito “ignorar ruído” conflita com novo pedido “guardar textos”.

## Veredito

**PARTIAL** — viável e desejável; **não implementado** porque o milestone priorizou vetor + descarte de ruído, não paridade com explicação BPMN em camadas.

## Próximo spike sugerido (006)

**006-vision-layered-schema** — Given PDF `003 Negócios 1`, when vision com schema `{ flow, lanes, annotations }`, then ≥10 nós fluxo + ≥2 lanes + textos laterais em `annotations` sem poluir nós.

## How to Run (comparação rápida)

```bash
# Vision (comportamento próximo do chat estrutural)
npx tsx .planning/spikes/004-fidelity-comparison/smoke-hybrid.mjs "C:\...\003 Negócios 1.pdf"

# Vetor only
npx tsx .planning/spikes/004-fidelity-comparison/debug-vector.mjs "C:\...\003 Negócios 1.pdf"
```

Compare `method`, contagem de nós e `sampleLabels` nos dois outputs.
