# Tela: `/areas/[id]`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/areas/[id]/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/areas/[id]` |
| Arquivo | `src/app/areas/[id]/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` |

## Objetivo de produto

Hub operacional de uma área: editar metadados, criar processos (unitário ou lote), acompanhar estágio e abrir detalhe do processo.

## Layout e navegação

- Breadcrumb: `Áreas` → `Detalhe da Área`
- Voltar → `/campaigns`
- Header com nome editável inline
- Mini-stats por estágio + lista de processos

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `area`, `processes`, `loading` | Dados principais |
| Inline edit | `name`, `description` |
| `createMode`, dialogs | batch create apenas |
| `loadData()` | campaign + processes + counts |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getCampaign(id)` | Load |
| `getProcessesByCampaign(id)` | Load |
| `getResponseCounts()` | Stats |
| `getChatMessageCounts()` | Stats |

## Fluxos de usuário

1. Carrega área e processos
2. Edita nome/descrição inline → PATCH campanha
3. Visualiza mini-stats (novo, docs, entrevista, completo, PA/ROI)
4. **Criar processo** → `/processes/new?campaignId={id}` (mesmo wizard de `/processes/new`)
5. **Criar lote** → refresh lista
6. Click processo → `/processes/{id}`
7. `AreaIntelligence` (≥2 processos) — insights IA por área

## Componentes filhos

- `AreaIntelligence` — ver componentes de área
- `Card`, `Dialog`, UI primitives

## APIs acionadas

| Método | Path |
|--------|------|
| GET | `/api/campaigns/{id}` |
| GET | `/api/processes/by-campaign/{id}` |
| GET | `/api/dashboard/response-counts` |
| GET | `/api/chat-messages/counts` |
| PATCH | `/api/campaigns/{id}` |
| POST | `/api/processes/batch` |

## Edge cases

- Área não encontrada → mensagem + voltar
- `AreaIntelligence` só renderiza com ≥2 processos
- Erros de create exibidos no dialog
