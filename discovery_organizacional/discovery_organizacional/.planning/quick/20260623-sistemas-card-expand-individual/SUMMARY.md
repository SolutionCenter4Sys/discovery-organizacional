---
status: complete
---

# Quick Task: sistemas-card-expand-individual

Corrigida a expansão visual dos cards em `/sistemas`: apenas o card clicado cresce; os adjacentes mantêm altura compacta.

## Alterações

- `src/app/sistemas/page.tsx` — `items-start` no grid (padrão já usado em `pipeline/page.tsx`)

## Causa raiz

Estado de expansão já era individual (`Set<string>`). O grid esticava todos os itens da linha ao expandir um card.

## Verificação

- Abrir `/sistemas`, expandir card com processos — cards vizinhos não devem crescer em altura
