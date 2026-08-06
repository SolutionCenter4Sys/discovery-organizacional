# Phase 11: Subflows e Richtext - Research

**Researched:** 2026-06-23
**Domain:** React Flow v12 parent/child grouping + Tiptap v3 inline rich text em nós do canvas
**Confidence:** HIGH (stack/APIs) · MEDIUM (UX n8n + integração Tiptap/undo sem spike)

## Summary

A Fase 11 entrega **grupos/subflows aninhados** no canvas AS-IS e **documentação richtext inline** no próprio nó subprocesso — sem modal, sem sair do editor. O projeto já tem o tipo `subprocess` registrado em `NODE_TYPES`, mapeamento `parentNode` ↔ `parentId` em `canvas.tsx` (hoje usado só para **lanes** em modo swimlane), `NodeResizer` em `node-frame.tsx`, e autosave que serializa `ReactFlowJson` inteiro como JSONB (campos novos não exigem migração SQL).

A implementação correta apoia-se na API nativa do React Flow v12: nó **pai** (`subprocess` redimensionável com título + painel Tiptap) e nós **filhos** com `parentId`, `extent: "parent"` e posição **relativa** ao canto superior-esquerdo do pai. Pais devem aparecer **antes** dos filhos no array `nodes`. [CITED: https://reactflow.dev/learn/layouting/sub-flows]

**Pré-requisitos de fases anteriores (bloqueantes):**
- **Phase 7 (SCHM-01/02):** `ReactFlowJson` v2 com `FlowNodeData.richtextContent?`, `ReactFlowNode.extent?`, `migrateReactFlowJson()` em todos os entry points.
- **Phase 7 (HIST-01):** copy/paste com remapeamento de IDs — subflows exigem colar **subárvore** (pai + filhos + edges internas).
- **Phase 8 (EDIT-01/03):** padrões WYSIWYG de label e resize elegente — reutilizar em título do subflow.

**Primary recommendation:** Refatorar `subprocess-node.tsx` para ser um **container redimensionável** (não um `NodeFrame` retangular pequeno); persistir `data.richtextContent` como HTML Tiptap; atribuir `parentId` + `extent: "parent"` aos filhos via drop/drag-stop + helper de ordenação de nós; isolar teclado do editor com classes `nodrag` / `nopan` / `nokey` do React Flow.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Container subflow (pai) | Browser / Client (`subprocess-node.tsx`) | — | Renderização, resize, título editável |
| Containment filhos (`parentId`, `extent`) | Browser / Client (`canvas.tsx` handlers) | Domínio puro (`subflow-utils.ts`) | RF exige estado local de nós; lógica de hit-test/ordenação testável em lib pura |
| Richtext inline (Tiptap) | Browser / Client (`subprocess-node.tsx` ou `subflow-richtext-editor.tsx`) | — | Editor só existe no DOM do nó |
| Persistência `richtextContent` | API / Backend (autosave PUT existente) | DB (JSONB `reactflow_json`) | Sem coluna nova; blob JSON já é canônico |
| Copy/paste subárvore | Browser / Client (`useFlowClipboard` Phase 7) | Domínio puro (`clone-subtree.ts`) | Remapeamento de IDs é regra de negócio pura |
| Export Mermaid | Domínio puro (`reactflow-to-mermaid.ts`) | — | Derivação unidirecional; richtext não entra no Mermaid |
| Schema v2 / migração | Domínio puro (`migrate-reactflow-json.ts`) | Tipos (`flowchart.ts`) | Normalização em load/autosave/import |

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SUBF-01 | Analista cria grupos/subflows aninhados (`parentId`, `extent: parent`) com título editável | API RF v12 sub-flows; padrão container em `subprocess-node`; handlers `onNodeDragStop` / drop; ordenação pai→filho; `NodeResizer` com dimensões default maiores |
| SUBF-02 | Analista edita richtext (negrito, listas, links) em painel inline estilo n8n, sem modal | Tiptap v3 + `@tiptap/starter-kit` + `@tiptap/extension-link`; BubbleMenu/toolbar compacta; `nodrag`/`nopan`/`nokey`; debounce `onUpdate` → `data.richtextContent` |
</phase_requirements>

## Project Constraints (from .cursor/rules/)

- **Human-first:** editor nunca bloqueado por IA; subflow editável manualmente sempre (`flowchart-asis.mdc`).
- **`reactflow_json` canônico;** `mermaid_definition` derivado via `reactFlowToMermaid` — richtext e hierarquia visual **não** precisam round-trip Mermaid nesta fase.
- **Sem React Flow Pro;** grouping via OSS (`parentId` + `extent`).
- **Sem migração SQL** para campos v2 — JSONB absorve `richtextContent`, `extent`, `parentId`.
- **Queries de fluxograma** somente via `flowchart-queries.ts`; autosave via API existente.
- **Convenções:** kebab-case em módulos; `"use client"` em componentes interativos; mensagens de UI em pt-BR.
- **Imports no topo;** sem inline imports.
- **Auth:** rotas de persistência já protegidas por `requireAuth` (Phase 11 não adiciona endpoints novos).

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@xyflow/react` | **^12.10.2** (já instalado) | `parentId`, `extent`, `NodeResizer`, `nodrag`/`nopan`/`nokey` | API oficial de sub-flows e interação em nós [CITED: reactflow.dev/learn/layouting/sub-flows] |
| `@tiptap/react` | **^3.27.1** | Shell React do editor richtext | Peer deps incluem React 19 [VERIFIED: npm registry] |
| `@tiptap/core` | **^3.27.1** | Engine Tiptap (peer obrigatório) | Bundled com ecossistema v3 |
| `@tiptap/pm` | **^3.27.1** | ProseMirror encapsulado (v3) | Evita conflito de `prosemirror-*` diretos |
| `@tiptap/starter-kit` | **^3.27.1** | Bold, italic, listas, headings | Cobre negrito + listas (SUBF-02) |
| `@tiptap/extension-link` | **^3.27.1** | Links clicáveis/editáveis | SUBF-02 exige links explicitamente |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `react-markdown` | ^9.1.0 (já instalado) | Render read-only do corpo | Modo visualização colapsado (opcional); edição = Tiptap |
| Vitest | ^3.2.4 (dev) | Testes unitários de utils | `subflow-utils`, migração, clipboard subtree |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Tiptap v3 | Lexical, Slate | Slate sem React 19; Lexical mais verboso — rejeitado no milestone [CITED: `.planning/research/STACK.md`] |
| Tipo `subprocess` como container | Novo tipo `group` RF | `subprocess` já na paleta e no BPM Mermaid `[[..]]`; estender tipo existente evita proliferar tipos |
| Modal de edição | Painel inline | SUBF-02 e anti-feature "Subflow como página separada" proíbem modal como fluxo principal |

**Installation:**

```bash
npm install @tiptap/react@^3.27.1 @tiptap/core@^3.27.1 @tiptap/pm@^3.27.1 @tiptap/starter-kit@^3.27.1 @tiptap/extension-link@^3.27.1
```

**Version verification (2026-06-23):**

```text
npm view @tiptap/react version          → 3.27.1
npm view @tiptap/starter-kit version    → 3.27.1
npm view @tiptap/extension-link version → 3.27.1
peerDependencies @tiptap/react          → react ^17||^18||^19
```

## Package Legitimacy Audit

> slopcheck instalado mas não encontrado no PATH do shell Windows nesta sessão — pacotes marcados `[ASSUMED]` para gate `checkpoint:human-verify` no planner.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| `@tiptap/react` | npm | ~8+ yrs (ecossystem) | alto | github.com/ueberdosis/tiptap | n/a | Approved com checkpoint |
| `@tiptap/core` | npm | ~8+ yrs | alto | github.com/ueberdosis/tiptap | n/a | Approved com checkpoint |
| `@tiptap/pm` | npm | v3 wrapper | alto | github.com/ueberdosis/tiptap | n/a | Approved com checkpoint |
| `@tiptap/starter-kit` | npm | ~8+ yrs | alto | github.com/ueberdosis/tiptap | n/a | Approved com checkpoint |
| `@tiptap/extension-link` | npm | ~8+ yrs | alto | github.com/ueberdosis/tiptap | n/a | Approved com checkpoint |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none (slopcheck indisponível no PATH)

*postinstall:* nenhum script reportado em `@tiptap/extension-link` via `npm view` nesta sessão.

## Architecture Patterns

### System Architecture Diagram

```text
[Paleta: arrastar "Subprocesso"]
        │
        ▼
[canvas.tsx onDrop / addNodeAt]
        │ cria nó pai type=subprocess, width×height default (ex. 420×300)
        ▼
[SubprocessNode — container]
        ├── Header: label editável (reuso padrão WYSIWYG Phase 8)
        ├── Body: Tiptap EditorContent (richtextContent HTML)
        └── NodeResizer (resize pai; filhos movem com pai via RF)
        │
        │ analista arrasta nós para dentro
        ▼
[onNodeDragStop / assignParentOnDrop]
        │ hit-test bounds do subprocess
        │ set parentId, extent:"parent", position relativa
        │ reorder nodes[] (pai antes dos filhos)
        ▼
[React Flow state nodes/edges]
        │
        ├──► useFlowAutosave ──PUT──► process_flowcharts.reactflow_json (JSONB)
        │
        └──► reactFlowToMermaid (label do subprocess [[..]]; filhos como nós flat)
```

### Recommended Project Structure

```text
src/
├── types/flowchart.ts                    # v2: richtextContent, extent
├── lib/flowchart/
│   ├── migrate-reactflow-json.ts         # Phase 7 — garantir campos opcionais
│   ├── subflow-utils.ts                  # NOVO: hit-test, reorder, clone subtree
│   ├── subflow-utils.test.ts             # NOVO: Vitest
│   └── reactflow-to-mermaid.ts           # Δ: documentar limitação filhos/richtext
├── components/processes/flowchart/editor/
│   ├── canvas.tsx                        # Δ: drop into subflow, delete cascade, mappers extent
│   ├── node-types/
│   │   ├── subprocess-node.tsx           # REFATORAR: container + richtext
│   │   └── subflow-richtext-editor.tsx   # NOVO (opcional): Tiptap isolado
│   └── hooks/ (Phase 7)
│       └── use-flow-clipboard.ts         # Δ: paste subtree com parentId remap
```

### Pattern 1: Subflow pai + filhos contidos

**What:** Nó `subprocess` é o grupo; filhos referenciam `parentId` do pai.

**When to use:** SUBF-01 — qualquer nó BPM arrastado para dentro do container.

**Example:**

```typescript
// Source: https://reactflow.dev/learn/layouting/sub-flows
const nodes = [
  {
    id: "sf-1",
    type: "subprocess",
    position: { x: 100, y: 100 },
    width: 420,
    height: 300,
    data: { label: "Conciliação fiscal", richtextContent: "<p>...</p>", source: "human" },
    zIndex: 0,
  },
  {
    id: "n-child-1",
    type: "action",
    parentId: "sf-1",
    extent: "parent",
    position: { x: 24, y: 72 }, // relativo ao pai
    data: { label: "Validar NF", source: "human" },
  },
];
```

**Mapper existente a estender** (`canvas.tsx` `toRfNodes` / `toFlowNode`):

```typescript
// Hoje: parentId ↔ parentNode apenas
// Adicionar: extent, zIndex, richtextContent round-trip em data
parentId: n.parentNode,
extent: n.extent,
```

### Pattern 2: Ordenação pai antes de filhos

**What:** React Flow exige que entradas pai precedam filhos no array `nodes`. [CITED: reactflow.dev/learn/layouting/sub-flows]

**When to use:** Após assign/remove de `parentId`, paste de clipboard, load de JSON legado.

**Example:**

```typescript
// Source: reactflow.dev — "Parents have to appear before their child nodes"
export function sortNodesParentsFirst(nodes: ReactFlowNode[]): ReactFlowNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const children = new Map<string, ReactFlowNode[]>();
  const roots: ReactFlowNode[] = [];
  for (const n of nodes) {
    const pid = n.parentNode;
    if (pid && byId.has(pid)) {
      (children.get(pid) ?? children.set(pid, []).get(pid)!).push(n);
    } else roots.push(n);
  }
  const out: ReactFlowNode[] = [];
  function visit(node: ReactFlowNode) {
    out.push(node);
    for (const c of children.get(node.id) ?? []) visit(c);
  }
  for (const r of roots) visit(r);
  return out;
}
```

### Pattern 3: Tiptap inline com isolamento de eventos RF

**What:** Editor dentro do nó sem disparar drag, pan, delete ou undo do canvas.

**When to use:** SUBF-02 — qualquer foco no painel richtext.

**Example:**

```tsx
// Source: @xyflow/react component-props (nodrag/nopan/nokey); tiptap.dev keyboard shortcuts
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";

function SubflowRichtextEditor({ content, onChange }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false, autolink: true }),
    ],
    content,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        class: "nodrag nopan nokey prose prose-sm min-h-[80px] p-2",
      },
    },
  });
  return <EditorContent editor={editor} />;
}
```

**Undo canvas vs Tiptap:** quando `editor.isFocused`, interceptar `Ctrl+Z`/`Ctrl+Y` no handler do canvas (Phase 7) e **não** chamar `undo()` do fluxograma — deixar Tiptap tratar. [CITED: tiptap.dev/docs/editor/core-concepts/keyboard-shortcuts]

### Pattern 4: Criar subflow vs converter seleção

| Fluxo | Entrada | Comportamento |
|-------|---------|---------------|
| **Paleta** | Drag "Subprocesso" | Cria pai com dimensões default grandes; sem filhos |
| **Context menu** | "Agrupar seleção" (≥2 nós) | Cria pai envolvendo bbox union + reparent filhos com posições relativas |
| **Converter** | Mudar tipo → subprocess | Nó único vira container; não cria filhos automaticamente |
| **Drop em container** | `onNodeDragStop` | Se centro do nó ∈ bounds do subprocess → `parentId` + `extent` |

**Recomendação:** implementar **paleta + drop-in-container** como caminho mínimo SUBF-01; "agrupar seleção" como enhancement se couber no mesmo plano.

### Pattern 5: Autosave de HTML richtext

**What:** `data.richtextContent` string HTML serializada dentro de `reactflow_json`.

**When to use:** Todo `onUpdate` Tiptap (debounce 300–500ms alinhado ao label).

**Persistência:** `useFlowAutosave` já faz `JSON.stringify` do blob — **sem alteração obrigatória no hook** [CITED: `.planning/research/ARCHITECTURE.md`]. Atualizar `semantic-diff.ts` para incluir `richtextContent` na assinatura semântica.

### Anti-Patterns to Avoid

- **Reutilizar `NodeFrame` rect pequeno para subflow:** impede área de drop e painel richtext — subprocess precisa layout próprio de container.
- **Confundir lane (`type: lane`) com subflow:** lanes usam `parentId` em modo swimlane para `area_id`; subflows operam em `layoutMode === "flow"` — não misturar handlers sem guard explícito.
- **Modal para richtext:** viola SUBF-02 e anti-feature do milestone.
- **Duplicar `duplicateNode` atual para subárvores:** hoje clona só um nó (`canvas.tsx` L504–522) — paste Phase 7 deve clonar filhos + edges internas.
- **Exportar richtext no Mermaid:** fora de escopo; `reactFlowToMermaid` continua `[[label]]` apenas.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Rich text editing | `contentEditable` raw / textarea Markdown | Tiptap v3 + starter-kit + link | Atalhos, listas, links, acessibilidade |
| Parent/child geometry | Manual absolute positioning ao mover pai | `parentId` + RF move children | RF já propaga drag do pai |
| Drag containment | Clamp manual em `onNodeDrag` | `extent: "parent"` | API suportada e testada pelo RF |
| HTML sanitization completa | Parser custom | Tiptap schema + `Link` com `validate`/`protocols` | XSS em `richtextContent` persistido |
| Clipboard subtree | Copy só IDs flat | Helper `cloneSubflowSubtree` + Phase 7 clipboard | `parentId` exige remapeamento hierárquico |

**Key insight:** Subflows são 80% configuração React Flow + 20% UX do container; o risco real está em **eventos de teclado** e **ordenação/remap de árvore**, não em geometria.

## Common Pitfalls

### Pitfall 1: Filhos fora do pai após resize

**What goes wrong:** Pai encolhe; filhos ficam visualmente fora ou `extent` bloqueia drag útil.

**Why it happens:** `NodeResizer` no pai altera `width`/`height` sem `expandParent` nos filhos.

**How to avoid:** `extent: "parent"` nos filhos; opcional `expandParent: true` se RF v12 expandir pai ao arrastar filho à borda [CITED: reactflow.dev/api-reference/types/node]; validar min height do pai ≥ header + editor.

**Warning signs:** Filhos com posição absoluta negativa ou maior que dimensão do pai.

### Pitfall 2: Ctrl+Z do canvas apaga edição Tiptap

**What goes wrong:** Undo global desfaz movimento de nó enquanto usuário edita texto.

**Why it happens:** Handler global `useUndoHistory` captura `Ctrl+Z` sem checar foco.

**How to avoid:** `if (document.activeElement?.closest(".ProseMirror")) return;` antes de undo canvas; mesma guarda do `deleteSelection` que já ignora INPUT/TEXTAREA (`canvas.tsx` L723–724).

### Pitfall 3: Delete do pai deixa órfãos

**What goes wrong:** Filhos com `parentId` apontando para id inexistente.

**Why it happens:** `removeNode` / `deleteSelection` filtra só nós selecionados.

**How to avoid:** `onNodesDelete` ou wrapper que inclui descendentes recursivos; ou limpar `parentId` dos órfãos.

### Pitfall 4: Array `nodes` com filho antes do pai

**What goes wrong:** Posicionamento errado ou filho não renderiza dentro do pai.

**Why it happens:** Paste/load não reordena.

**How to avoid:** `sortNodesParentsFirst` em load, paste e após reparent.

### Pitfall 5: Copy/paste perde hierarquia

**What goes wrong:** Filhos colados sem `parentId` ou com id de pai antigo.

**Why it happens:** HIST-01 Phase 7 implementado só para seleção flat.

**How to avoid:** Se seleção contém pai subprocess, incluir todos `nodes.where(parentId === pai)` + edges entre eles; remap ids em bloco.

### Pitfall 6: Mermaid deriva topologia flat

**What goes wrong:** `reactFlowToMermaid` exporta filhos como nós de topo — hierarquia visual perdida no `.mmd`.

**Why it happens:** Export atual ignora `parentNode` (by design para lanes).

**How to avoid:** Documentar limitação v2.0; opcional futuro: subgraph Mermaid. **Não bloquear Fase 11** — invariante do produto é `reactflow_json` canônico.

### Pitfall 7: XSS via links em `richtextContent`

**What goes wrong:** HTML persistido com `javascript:` links.

**How to avoid:** `Link.configure({ validate: (url) => /^https?:\/\//.test(url) })`; considerar strip on save.

## Code Examples

### Assign parent on drag stop

```typescript
// Source: reactflow.dev sub-flows + codebase canvas.tsx handleNodeDragStop pattern
export function findSubflowParentAt(
  point: { x: number; y: number },
  nodes: Node[],
  selfId: string
): Node | null {
  const subprocesses = nodes.filter(
    (n) => n.type === "subprocess" && n.id !== selfId
  );
  for (const p of subprocesses) {
    const w = p.width ?? 420;
    const h = p.height ?? 300;
    const { x, y } = p.position;
    if (point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h) {
      return p;
    }
  }
  return null;
}
```

### Tiptap toolbar compacta (estilo n8n)

```tsx
// Source: tiptap.dev — BubbleMenu pattern [ASSUMED layout from n8n sticky notes]
import { BubbleMenu } from "@tiptap/react/menus";

{editor && (
  <BubbleMenu editor={editor} className="nodrag nopan flex gap-1 rounded border bg-surface p-1">
    <button type="button" onClick={() => editor.chain().focus().toggleBold().run()}>B</button>
    <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()}>•</button>
    <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()}>1.</button>
  </BubbleMenu>
)}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `parentNode` | `parentId` | RF v11.11+ / v12 | Já mapeado em `canvas.tsx` |
| Subprocess = card BPM pequeno | Subprocess = container + richtext | Phase 11 | Refatoração `subprocess-node.tsx` |
| Schema v1 | v2 opcional (`richtextContent`, `extent`) | Phase 7 | Phase 11 depende |
| Label textarea | Tiptap HTML persistido | Phase 11 | SUBF-02 |

**Deprecated/outdated:**
- `parentNode` em novos código paths — usar `parentId` no runtime RF; `parentNode` só na serialização TS se mantido por compat.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | UX n8n = header título + corpo richtext inline no mesmo nó (sem modal) | Summary | Retrabalho de UI |
| A2 | Tipo `subprocess` serve como container (não criar tipo `group` separado) | Standard Stack | Conflito BPM se subprocess card pequeno ainda necessário |
| A3 | Subflows só em `layoutMode === "flow"` (não swimlane) | Pitfalls | Colisão com lanes |
| A4 | `BubbleMenu` disponível em `@tiptap/react` v3 para toolbar compacta | Code Examples | Fallback para toolbar fixa no header |
| A5 | Phase 7 entrega HIST-01 com remapeamento hierárquico antes da 11 | Dependencies | Paste manual incompleto |

## Open Questions

1. **Subprocess BPM card vs container grande**
   - What we know: paleta já tem "Subprocesso"; Mermaid usa `[[label]]`.
   - What's unclear: analistas ainda precisam do card pequeno **sem** filhos?
   - Recommendation: um único tipo `subprocess` — collapsed pequeno quando vazio, expandido quando tem filhos/richtext; validar com ORG em UAT.

2. **Agrupar seleção no context menu**
   - What we know: SUBF-01 não exige explicitamente; melhora UX.
   - Recommendation: incluir se esforço ≤ 1 tarefa; senão deferir quick task.

3. **Nested subflows (subprocess dentro de subprocess)**
   - What we know: RF suporta aninhamento [CITED: reactflow.dev].
   - Recommendation: permitir tecnicamente; testar z-index e hit-test; não bloquear v1 da fase.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vitest / Next | ✓ | v23.8.0 | — |
| `@xyflow/react` | Subflows | ✓ | 12.10.2 | — |
| Tiptap packages | Richtext | ✗ (não instalados) | — | `npm install` (planejado) |
| OpenAI / DB | Autosave | ✓ (projeto) | — | — |
| jsdom / RTL | Component tests | ✗ | — | Testar libs puras em `node` env |

**Missing dependencies with no fallback:**
- Pacotes `@tiptap/*` — instalar na primeira tarefa da fase.

**Missing dependencies with fallback:**
- jsdom — testes de integração Tiptap ficam manuais ou Wave 0 opcional.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 3.2.4 |
| Config file | `vitest.config.ts` |
| Quick run command | `npm test -- src/lib/flowchart/subflow-utils.test.ts` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SUBF-01 | `sortNodesParentsFirst` coloca pai antes dos filhos | unit | `npm test -- src/lib/flowchart/subflow-utils.test.ts` | ❌ Wave 0 |
| SUBF-01 | `assignParentAtPoint` define `parentId` + posição relativa | unit | idem | ❌ Wave 0 |
| SUBF-01 | `cloneSubflowSubtree` remapa ids de árvore | unit | idem | ❌ Wave 0 |
| SUBF-01 | Deletar pai inclui descendentes | unit | `npm test -- src/lib/flowchart/subflow-utils.test.ts` | ❌ Wave 0 |
| SUBF-02 | HTML `richtextContent` sobrevive `migrateReactFlowJson` round-trip | unit | `npm test -- src/lib/flowchart/migrate-reactflow-json.test.ts` | ❌ Phase 7 dep |
| SUBF-02 | `semantic-diff` detecta mudança em `richtextContent` | unit | `npm test -- src/lib/flowchart/semantic-diff.test.ts` | ❌ Wave 0 |
| SUBF-01/02 | Edição inline sem modal | manual | Checklist UAT no editor | — |

### Sampling Rate

- **Per task commit:** `npm test -- src/lib/flowchart/subflow-utils.test.ts`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green + checklist manual SUBF-01/02 no browser

### Wave 0 Gaps

- [ ] `src/lib/flowchart/subflow-utils.ts` — hit-test, sort, clone, collect descendants
- [ ] `src/lib/flowchart/subflow-utils.test.ts` — cobre SUBF-01
- [ ] `src/lib/flowchart/semantic-diff.test.ts` — `richtextContent` em assinatura
- [ ] Atualizar `nodeSemanticSignature` em `semantic-diff.ts` para `richtextContent`
- [ ] (Opcional) `@testing-library/react` + `jsdom` se quiser testar mount Tiptap — **não obrigatório** para Nyquist desta fase

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | no (reuso sessão) | — |
| V3 Session Management | no | — |
| V4 Access Control | yes | `requireAuth` nas rotas de autosave existentes |
| V5 Input Validation | yes | Validar URLs em `Link` extension; limitar tags HTML ao schema Tiptap |
| V6 Cryptography | no | — |

### Known Threat Patterns for Tiptap + JSONB

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Stored XSS via `richtextContent` | Tampering | Tiptap schema restrito; `Link` validate `https?`; não usar `dangerouslySetInnerHTML` fora do Tiptap |
| `javascript:` en links | Spoofing | `protocols: ["http", "https", "mailto"]` no Link extension |
| HTML injection no export PDF | Info disclosure | Export PDF client-side — sanitizar mesmo conteúdo do editor |

## Sources

### Primary (HIGH confidence)

- [CITED: https://reactflow.dev/learn/layouting/sub-flows] — `parentId`, `extent: 'parent'`, ordenação pai→filho, posição relativa
- [CITED: https://reactflow.dev/api-reference/types/node] — `expandParent`, `extent`, `zIndex`
- [CITED: https://reactflow.dev/learn/troubleshooting/migrate-to-v12] — `parentNode` → `parentId`
- [VERIFIED: npm registry] — `@tiptap/react@3.27.1` peerDeps React 19
- Codebase — `canvas.tsx`, `subprocess-node.tsx`, `flowchart.ts`, `node-frame.tsx`, `use-flow-autosave.ts`

### Secondary (MEDIUM confidence)

- [CITED: https://tiptap.dev/docs/editor/core-concepts/keyboard-shortcuts] — atalhos e override
- `.planning/research/STACK.md`, `ARCHITECTURE.md`, `FEATURES.md` — decisões milestone v2.0
- `node_modules/@xyflow/react` — classes `nodrag`, `nopan`, `nokey`

### Tertiary (LOW confidence)

- Padrão visual n8n sticky note — inferido de FEATURES.md, não verificado com screenshot nesta sessão

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** — RF v12 + Tiptap 3.27.1 verificados
- Architecture: **HIGH** — padrões alinhados ao codebase existente
- Pitfalls: **MEDIUM** — integração Tiptap/undo não prototipada (spike 2h recomendado no planner)

**Research date:** 2026-06-23
**Valid until:** 2026-07-23 (Tiptap/RF estáveis); revalidar se Phase 7 atrasar schema v2

## RESEARCH COMPLETE

**Phase:** 11 - Subflows e Richtext
**Confidence:** HIGH (stack) / MEDIUM (integração UX)

### Key Findings

- Subflows usam API nativa RF v12: `parentId` + `extent: "parent"` + ordenação pai→filho — já há mapeamento parcial `parentNode`↔`parentId` para lanes.
- `subprocess-node.tsx` deve virar **container redimensionável** com título + Tiptap; não reutilizar `NodeFrame` retangular pequeno.
- Tiptap v3.27.1 com React 19; instalar `starter-kit` + `extension-link` para SUBF-02.
- Isolar eventos com `nodrag`/`nopan`/`nokey`; guardar undo canvas quando foco em `.ProseMirror`.
- Phase 7 bloqueante: schema v2 (`richtextContent`, `extent`) + clipboard com subárvore.
- Autosave não precisa mudança estrutural; atualizar `semantic-diff` para richtext.
- Testes: Vitest em `subflow-utils` (node env); UI manual para Tiptap inline.

### File Created

`.planning/phases/11-subflows-e-richtext/11-RESEARCH.md`

### Confidence Assessment

| Area | Level | Reason |
|------|-------|--------|
| Standard Stack | HIGH | npm + docs RF verificados |
| Architecture | HIGH | Encaixa em canvas/subprocess existentes |
| Pitfalls | MEDIUM | Conflitos teclado/undo não spikeados |

### Open Questions

- Card subprocess pequeno vs só container — validar com ORG
- Agrupar seleção — opcional no escopo
- Aninhamento de subflows — permitir, testar z-index

### Ready for Planning

Research complete. Planner can now create PLAN.md files.
