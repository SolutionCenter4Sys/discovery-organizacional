# Phase 23: Correções Metadados — Context

**Gathered:** 2026-06-26
**Status:** Ready for execution
**Source:** UAT analista de negócios — gatilho descarta rascunho manual

## Goal

Editar gatilhos/atores/sistemas não deve resetar o canvas para a versão publicada da IA.

## Decisions

- Merge parcial no `onUpdated` preservando `reactflow_json` / `mermaid_definition` da versão ativa na UI.
- `FlowchartEditor` só re-sincroniza JSON quando `id` ou `version` mudam (ou migração null→json).
