# Phase 50: Visualização simples — UI-SPEC

**Status:** Ready for planning  
**Date:** 2026-07-10  
**Source:** 50-CONTEXT.md (smart discuss locked)

## 1. Surface

| Item | Spec |
|------|------|
| Location | `OperationalMetricsBar` — topo do canvas do editor |
| Primary control | Toggle button **“Visualização simples”** |
| Secondary control | Toggle button **“Animações”** (substitui checkbox nativo atual) |
| Layout | Chips de métricas à esquerda; toggles agrupados à direita (`ml-auto`, gap 8px) |

## 2. Toggle button (shared pattern)

Replace native checkboxes with pill toggle buttons:

| State | Visual |
|-------|--------|
| OFF | `bg-white/5`, border `border-white/10`, text `text-foursys-text-muted`, icon muted |
| ON | `bg-foursys-accent/20`, border `border-foursys-accent/40`, text `text-foursys-accent`, icon accent |
| Disabled | `opacity-40`, `cursor-not-allowed`, no hover |
| Transition | `transition-colors duration-150 ease-out` on bg/border/text; optional scale `active:scale-[0.97]` |

**Sizing:** `h-7` · `px-2.5` · `text-[11px]` · `rounded-md` · gap icon+label `gap-1.5`  
**Icons (lucide):**
- Visualização simples: `Eye` (OFF) / `EyeOff` (ON)
- Animações: `Sparkles` (or `Zap`) — filled feel when ON

**A11y:** `role="switch"` · `aria-checked` · `aria-label` em pt-BR · keyboard Space/Enter

## 3. Copy

| Control | Label | Title (tooltip) |
|---------|-------|-----------------|
| Simple | `Visualização simples` | `Oculta tempo e SLA nos cards e pausa animações de transferência` |
| Animations | `Animações` | `Mostra partículas de transferência nas edges com frequência` |

## 4. Behavior (view-only)

| Condition | Effect |
|-----------|--------|
| Simple OFF, Anim ON | Badges duração+SLA visíveis; animateMotion ON |
| Simple OFF, Anim OFF | Badges visíveis; animateMotion OFF |
| Simple ON | Badges duração+SLA hidden; responsável/sistemas remain; Anim toggle **disabled** + effective anim OFF |
| Subprocess Σ | Always visible (not gated) |
| Edge frequency label | Always visible when data exists |
| Metrics bar Σ/lead | Always visible |
| Property panels | Unchanged — duration/SLA editable |

## 5. Data / state

- `simpleView: boolean` — `useState(false)` in `canvas.tsx` (session only)
- Inject `__simpleView` into node render path (or React context) — **not** persisted in `reactflow_json`
- Effective anim: `!simpleView && showTransferAnimationsGlobal`
- Reuse edge injection pattern of `__globalTransferAnimations`

## 6. Out of scope

- localStorage persistence
- Hiding metrics bar or subprocess Σ
- Hiding edge frequency labels
- Changing property panel fields

## 7. Acceptance visuals

1. Two pill toggles at top-right of metrics bar (no native checkbox)
2. Simple ON → duration/SLA lines gone from action cards within one paint
3. Simple ON → transfer particles stop; Anim control greyed out
4. Simple OFF → previous Anim preference restored (state preserved while disabled)
