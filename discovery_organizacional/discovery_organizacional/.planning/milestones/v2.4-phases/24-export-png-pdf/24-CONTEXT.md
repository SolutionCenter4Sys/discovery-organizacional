# Phase 24: Export PNG/PDF — Context

**Gathered:** 2026-06-26
**Status:** Ready for execution
**Source:** UAT — PDF exportado em branco

## Goal

PNG/SVG/PDF devem incluir nós HTML + arestas SVG do React Flow.

## Decisions

- Usar `html-to-image` no elemento `.react-flow` (padrão React Flow).
- Excluir minimap/controls do capture; fit opcional via `getViewportForBounds`.
