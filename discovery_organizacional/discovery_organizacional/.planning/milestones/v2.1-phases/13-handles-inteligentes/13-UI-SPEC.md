---
phase: 13
slug: handles-inteligentes
status: draft
shadcn_initialized: true
preset: base-nova / neutral / lucide (components.json)
created: 2026-06-24
---

# Phase 13 — UI Design Contract

> Contrato visual e de interação para **Handles Inteligentes** (CONN-04, CONN-05). Gerado durante plan-phase; herda design system Phase 8.

**Requisitos cobertos:** CONN-04, CONN-05  
**Depende de:** Phase 12 (multi-edge), Phase 8 (shapes clipPath)

---

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn/ui v4 |
| Canvas lib | `@xyflow/react` 12.x |
| Tokens | `src/app/globals.css` (`--c-primary`, `--c-accent`, `--flow-*`) |
| Componente alvo | `node-frame.tsx` + `globals.css` |

**Regra:** Não alterar paleta de nós nem edge hover (EDGE-10 = Phase 14).

---

## CONN-04 — Handle Visibility

### Estados

| Estado | Handles | pointer-events | Transição |
|--------|---------|----------------|-----------|
| Repouso | `opacity: 0` | `none` | default |
| Hover nó | `opacity: 1` | `all` | `mouseenter` imediato |
| Saindo | fade out após **175ms** | `all` até hide | `mouseleave` + timer |
| Drag conexão | `opacity: 1` | `all` | `onConnectStart` → pin até `onConnectEnd` |

### Dimensões

| Elemento | Valor | Notas |
|----------|-------|-------|
| Handle visível | 8×8px (default RF) | Manter tamanho atual |
| Linger zone (invisível) | `inset: -12px` no wrapper | Expande hit area card→handle |
| Transition opacity | `120ms ease` | Respeitar `prefers-reduced-motion: reduce` → `0ms` |
| Hide delay | **175ms** | Range CONTEXT 150–200ms |

### Cores (inalteradas)

| Handle | Cor |
|--------|-----|
| target (`*-t`) | `rgb(var(--c-primary))` |
| source (`*-s`) | `rgb(var(--c-accent))` |

### Classes CSS (adicionar em `globals.css`)

```css
.flow-node-hover-zone { position: relative; }
.flow-node-hover-zone::after {
  content: "";
  position: absolute;
  inset: -12px;
  pointer-events: auto;
}
.flow-node--handles-visible .react-flow__handle {
  opacity: 1;
  pointer-events: all;
}
.react-flow__node:not(.flow-node--handles-visible) .react-flow__handle {
  opacity: 0;
  pointer-events: none;
}
```

**Proibido:** handles visíveis em repouso no canvas (UAT item 2).

---

## CONN-05 — Handle Placement

### Diamond (decision)

Handles nos **vértices** do losango (mesmo polígono que `clipPath`):

| Side | left | top | Handle IDs |
|------|------|-----|------------|
| top | 50% | 0% | top-t, top-s |
| right | 100% | 50% | right-t, right-s |
| bottom | 50% | 100% | bottom-t, bottom-s |
| left | 0% | 50% | left-t, left-s |

### Parallelogram (system)

Midpoints das arestas de `polygon(10% 0, 100% 0, 90% 100%, 0 100%)`:

| Side | left | top |
|------|------|-----|
| top | 55% | 0% |
| right | 95% | 50% |
| bottom | 45% | 100% |
| left | 5% | 50% |

### Circle (start/end)

Cardinais no bbox: 50%/0%, 100%/50%, 50%/100%, 0%/50% — borda circular alinha ao bbox.

### Rect / card / dense

Posição default React Flow (sem override `left`/`top`) — bbox = shape visível.

### Resize

Todas coordenadas em **%** do wrapper do nó — devem acompanhar `NodeResizer` sem recalcular px.

---

## Interaction Flow

```text
[Repouso] handles opacity 0
    ↓ mouseenter card (linger zone)
[Visible] handles opacity 1
    ↓ mouseleave
[Timer 175ms] ──cancel if──→ enter handle / onConnectStart
    ↓ timeout
[Repouso]
```

---

## Accessibility

- Handles permanecem focáveis apenas quando visíveis (`pointer-events: all`)
- `prefers-reduced-motion: reduce` — desativar transition de opacity
- Sem mudança em contraste de target/source (já distinguidos por cor)

---

## Manual Verification (UAT)

1. Abrir processo com nó **decisão** — handles nos 4 vértices do losango, não flutuando fora
2. Repouso — nenhum handle visível até hover no card
3. Hover → mover cursor para handle → iniciar drag — handles permanecem até soltar conexão
4. Redimensionar losango/sistema — handles acompanham vértices

---

*Fontes: 13-CONTEXT.md, 13-RESEARCH.md, node-frame.tsx, 08-UI-SPEC.md, v2.1-REQUIREMENTS.md*
