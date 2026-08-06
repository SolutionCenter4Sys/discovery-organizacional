# Tela: `/processes/new`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/processes/new/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/processes/new` |
| Arquivo | `src/app/processes/new/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` |

## Objetivo de produto

Wizard de criação de processo em 4 modos: import visual (PDF/PNG/SVG), manual em branco, IA por descrição textual, ou preparação para import Miro.

## Layout e navegação

- Grid de 4 cards de modo → formulário contextual
- Botão "Mudar opção" volta ao grid
- Query `?campaignId=` pré-seleciona área (entrada a partir de `/areas/[id]`)
- Voltar: `/areas/{campaignId}` quando `campaignId` na URL; senão `/processes`

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `campaigns`, `mode`, `form`, `loading`, `error`, `errorDetails` | Wizard |
| `useEffect` | `getCampaigns()` |
| `handleCreate()` | `fetch` direto (não só supabase-queries) |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getCampaigns()` | Select de área opcional |

## Fluxos de usuário

1. Escolher modo: **Import visual** | **Manual** | **IA descrição** | **Miro**
2. Preencher nome + área (opcional) + campos do modo
3. Criar → redirect conforme modo:
   - Import com arquivo → `/processes/{id}?fitView=1`
   - Manual → `/processes/{id}`
   - IA descrição → `/processes/{id}`
   - Miro → `/processes/{id}?import=miro`

## Modos e APIs

| Modo | API | Body |
|------|-----|------|
| Manual | `POST /api/processes/blank` | JSON nome + campaign_id |
| Import visual | `POST /api/processes/from-import?processId=` | FormData arquivo |
| IA | `POST /api/processes/from-description` | JSON descrição |
| Miro | `POST /api/processes/blank` | depois picker no hub |

## Edge cases

- Nome obrigatório; descrição obrigatória no modo IA
- Erros de import retornam `details[]` exibidos na UI
- Import sem arquivo ainda cria blank
- Validação client antes de submit
