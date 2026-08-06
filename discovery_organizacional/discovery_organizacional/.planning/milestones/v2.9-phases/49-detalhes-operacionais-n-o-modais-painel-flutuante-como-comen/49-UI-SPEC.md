# Phase 49 — UI-SPEC

**Status:** Draft  
**Phase:** Detalhes operacionais não-modais  
**Date:** 2026-07-10

## Intent

Painel de detalhes operacionais flutuante, não-modal, paridade visual/comportamental com `NodeCommentPopover` — analista navega o canvas enquanto edita.

## Surface

| Element | Spec |
|---------|------|
| Container | `position: fixed`, `z-index: 55`, width 360px, `max-height: 60vh`, scroll interno |
| Chrome | Header com grip + título “Detalhes da etapa” + label do nó + botão X |
| Backdrop | Nenhum |
| Motion | Entrada `flowComment-in` 160ms (reusar keyframes dos comentários) |
| Colors | `bg-foursys-surface`, `border-white/10`, tokens existentes |

## Interaction

| Action | Behavior |
|--------|----------|
| Open | Âncora em `getBoundingClientRect()` do nó (right/top) |
| Click outside | Não fecha |
| Esc / X | Fecha |
| Drag header | Move painel (clamp viewport) |
| Open comments | Fecha detalhes (e vice-versa) |
| Switch node | Auto-save nó anterior → troca form |
| Salvar | Persiste; painel permanece aberto |

## Out of scope

- `SubprocessPropertyPanel` (continua Sheet)
- Redesign de campos do formulário
