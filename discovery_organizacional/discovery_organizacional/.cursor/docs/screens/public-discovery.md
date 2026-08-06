# Tela: `/d/[slug]` — Discovery público

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/d/[slug]/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/d/[slug]` |
| Arquivo | `src/app/d/[slug]/page.tsx` |
| Auth | **Pública** (sem AppShell gate) |
| Proxy | `PUBLIC_PAGE_PREFIXES` inclui `/d/` |

## Objetivo de produto

Onboarding do **entrevistado** via link da campanha: identifica-se, cria processo vazio e é encaminhado ao login para iniciar entrevista.

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `campaign`, `loading`, `notFound` | Campanha por slug |
| `name`, `email`, `starting` | Form |
| `useEffect` | `getCampaignBySlug(slug)` |
| `handleStart` | `createProcess()` → redirect login |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getCampaignBySlug(slug)` | Load (API pública) |
| `createProcess({ campaign_id, ... })` | Submit (API pública) |

## Fluxos de usuário

1. Carrega campanha pelo slug da URL
2. Exibe modo quick vs deep conforme `campaign.mode`
3. Nome obrigatório; e-mail coletado na UI mas **não enviado** ao backend
4. **Iniciar** → POST processo → `/login?next=/chat/{processId}`

## APIs acionadas

| Método | Path | Auth |
|--------|------|------|
| GET | `/api/campaigns/by-slug/{slug}` | Pública |
| POST | `/api/processes` | Pública |

## Edge cases

- Slug inválido → "Link não encontrado"
- Processo criado com `process_name: ""` (nome preenchido depois no chat)
- E-mail não persistido — apenas UX do form
