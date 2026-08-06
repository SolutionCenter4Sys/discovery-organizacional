---
slug: sistemas-card-expand-individual
created: 2026-06-23
---

# Expansão individual dos cards na página Sistemas

## Problema

Ao expandir um card em `/sistemas`, os cards adjacentes na mesma linha também crescem em altura — parecem expandidos, embora o estado (`Set<string>`) já seja por ID.

## Causa

CSS Grid com `align-items: stretch` (padrão): todos os itens da linha igualam a altura do mais alto.

## Escopo

- Adicionar `items-start` ao grid em `src/app/sistemas/page.tsx` (mesmo padrão de `pipeline/page.tsx`)

## Fora de escopo

- Refatorar estado de expansão (já correto)
- Alterar layout do catálogo (`/catalog`)
