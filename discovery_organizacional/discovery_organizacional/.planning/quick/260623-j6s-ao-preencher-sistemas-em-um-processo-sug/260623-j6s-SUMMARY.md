---
quick_id: 260623-j6s
status: complete
---

# Quick Task 260623-j6s — Autocomplete de sistemas no processo

## O que foi feito

- `ensureCatalogSystem` / `getCatalogSystemByName` em `catalog-queries.ts` — cria no catálogo se o nome ainda não existir (case-insensitive)
- PATCH `/api/processes/[id]/flowchart/fields` chama `ensureCatalogSystem` para cada sistema enviado
- `EditableList` ganhou dropdown interativo: sugestões ao focar, clique adiciona direto, linha «Adicionar ao catálogo» para nomes novos
- `SystemsBadgesEditable` carrega `getCatalogSystems()` e passa sugestões ao editor

## Arquivos

- `src/lib/db/catalog-queries.ts`
- `src/lib/db/catalog-systems.test.ts`
- `src/app/api/processes/[id]/flowchart/fields/route.ts`
- `src/components/ui/editable-list.tsx`
- `src/components/processes/flowchart/systems-badges.tsx`

## Verificação

- `npm test -- src/lib/db/catalog-systems.test.ts` — 4 passed

## Uso

Na seção **Sistemas** do processo (ApprovedView / CoherentLanding): focar o campo lista sugestões do catálogo; digitar filtra; clicar adiciona; nome novo mostra opção de criar no catálogo (persistido via PATCH).
