# Quick Task: Unificar jornada de criação de processo

## Objetivo

Todas as entradas de novo processo (exceto lote e onboarding público) devem usar o wizard `/processes/new`.

## Tarefas

1. **process-new** — aceitar `?campaignId=` para pré-selecionar área e voltar para `/areas/{id}`
2. **area-detail** — remover dialog de criação unitária; botão "Novo Processo" navega para `/processes/new?campaignId={id}`
3. **Docs** — atualizar `process-new.md` e `area-detail.md`

## Fora de escopo

- Criação em lote (`/api/processes/batch`) permanece no dialog da área
- Onboarding público `/d/[slug]` (respondente)
