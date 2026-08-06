---
status: human_needed
phase: 49
score: 4/4
date: 2026-07-10
---

# Verification — Phase 49

## Must-haves (automated / code)

| # | Criterion | Evidence | Status |
|---|-----------|----------|--------|
| 1 | Sem backdrop ao abrir detalhes | `ActionPropertyPanel` renderiza `fixed` div, sem `Sheet` | passed |
| 2 | Esc/X fecham; clique fora não | listeners Esc + botão X; sem outside-click handler | passed |
| 3 | Salvar mantém painel aberto | `handleSave` não chama `onOpenChange(false)` | passed |
| 4 | Troca de nó auto-salva | `useEffect` flush via `buildOperationalPatch` | passed |
| 5 | Exclusão mútua comentários | `openNodeProperties` → `onCloseComments`; `openCommentsForNode` limpa panel | passed |
| 6 | Testes unitários | `build-operational-patch.test.ts` — 3 passed | passed |

## Human verification

1. Abrir “Detalhes operacionais” em uma ação — confirmar que o canvas aceita pan/zoom/seleção com o painel aberto
2. Arrastar o painel pelo header; fechar com Esc e X
3. Editar duração, Salvar, confirmar que o painel permanece e o chip/badge atualiza
4. Com painel aberto, abrir detalhes de outro nó — valores do anterior persistem; form troca
5. Abrir comentários com detalhes abertos (e vice-versa) — só um permanece

## Gaps

None for automated criteria. UAT visual recommended above.
