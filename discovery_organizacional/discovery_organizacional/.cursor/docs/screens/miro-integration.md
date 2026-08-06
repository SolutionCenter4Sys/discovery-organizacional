# Tela: `/integrations/miro`

**Última revisão:** 2026-06-23  
**Fonte:** `src/app/integrations/miro/page.tsx`

> **BETA desabilitada:** badge BETA no título; banner de indisponibilidade; botões Conectar/Reautenticar ocultos enquanto `isMiroFeatureEnabled()` for `false`.

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/integrations/miro` |
| Arquivo | `src/app/integrations/miro/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` |

## Objetivo de produto

Status da integração OAuth Miro e ações conectar/reautenticar para import de frames no fluxograma.

## Query params

| Param | Efeito |
|-------|--------|
| `?ok=1` | Banner sucesso pós-callback OAuth |
| `?error=` | Banner erro OAuth |

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `status`, `loading` | Config + token válido |
| `useEffect` | `getMiroStatus()` |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getMiroStatus()` | Mount + após callback |

## Fluxos de usuário

1. Verifica se `MIRO_*` env vars configuradas
2. Mostra se usuário tem token válido
3. **Conectar** / **Reautenticar** → navega `/api/miro/auth/start`
4. Callback OAuth (público) → redirect de volta com `?ok=1`

## APIs acionadas

| Método | Path |
|--------|------|
| GET | `/api/miro/status` |
| GET | `/api/miro/auth/start` (navegação) |
| GET | `/api/miro/auth/callback` (pública) |

Ver [../lib/miro-integration.md](../lib/miro-integration.md).

## Edge cases

- `configured === false` → aviso de env vars ausentes
- `Suspense` wrapper na page
- Reload status quando query params de callback presentes
