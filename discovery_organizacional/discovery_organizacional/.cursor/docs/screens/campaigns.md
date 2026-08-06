# Tela: `/campaigns` (Áreas)

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/campaigns/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/campaigns` |
| Arquivo | `src/app/campaigns/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` |

## Objetivo de produto

Listar e governar **áreas de discovery** (campanhas): CRUD, métricas agregadas (PA, ROI, estágios) e navegação para detalhe da área.

## Layout e navegação

- Sidebar: **COLETA → Áreas**
- Breadcrumb: `Áreas`
- Grid de cards + dialogs criar/editar/excluir

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `areas`, `loading` | Lista de campanhas enriquecida |
| Dialogs | create, edit, delete |
| `loadAreas()` | `getCampaigns()` + counts por área |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getCampaigns()` | Load / refresh |
| `getChatMessageCounts()` | Por área — msgs de chat |
| `getProcessesByCampaign(id)` | Por área — processos |

## Fluxos de usuário

1. Lista cards com stats (PA, ROI, estágios discovery)
2. **Criar área** → dialog → POST → redirect `/areas/{id}`
3. **Editar** nome/descrição via dialog
4. **Excluir** com confirmação (aviso se há processos)
5. Click no card → `/areas/{id}`

## Componentes filhos

- `Card`, `Dialog`, `Button`, `Input`, `Label`
- `StageIndicator` (inline)

## APIs acionadas

| Método | Path |
|--------|------|
| GET | `/api/campaigns` |
| GET | `/api/chat-messages/counts` |
| GET | `/api/processes/by-campaign/{id}` |
| POST | `/api/campaigns` |
| PATCH | `/api/campaigns/{id}` |
| DELETE | `/api/campaigns/{id}` |

## Edge cases

- Erros de load engolidos silenciosamente (`.catch` vazio)
- Delete bloqueado ou avisado se processos vinculados
- Empty state com CTA criar primeira área
