# Tela: `/chat/[processId]`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/chat/[processId]/page.tsx`, `src/components/chat/chat-container.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/chat/[processId]` |
| Arquivo | `src/app/chat/[processId]/page.tsx` |
| Auth | Protegida (respondente após `/d/[slug]` + login) |
| Layout | Full-screen (`h-screen`) |

## Objetivo de produto

Entrevista guiada (wizard) Quick Scan, Deep Discovery ou Re-Discovery para capturar respostas Q11–Q20 e calcular scores.

## Query params

| Param | Valor |
|-------|-------|
| `?mode=quick` | Quick Scan |
| `?mode=deep` | Deep Discovery (default) |
| `?mode=rediscovery` | Re-Discovery |

## Estado na page

Mínimo — `useSearchParams` para `mode`; lógica no `ChatContainer`.

## Componentes filhos

- `ChatContainer` — ver [../components/chat-ui.md](../components/chat-ui.md)

## APIs (via ChatContainer)

| Método | Path |
|--------|------|
| GET | `/api/processes/{id}` |
| GET | `/api/responses/{id}` |
| POST | `/api/responses/upsert` |
| POST | `/api/scores/upsert` |
| PATCH | `/api/processes/{id}` |
| POST | `/api/document-analysis` |
| POST | `/api/chat` (streaming) |

## Fluxos de usuário

1. Header com voltar → `/processes/{id}`
2. Wizard por steps com perguntas
3. Upload documento opcional no fluxo
4. Conclusão → overlay + redirect (lógica no container)

## Edge cases

- Modo inválido → fallback `deep`
- Protegida: respondente precisa login após criar processo em `/d/[slug]`
