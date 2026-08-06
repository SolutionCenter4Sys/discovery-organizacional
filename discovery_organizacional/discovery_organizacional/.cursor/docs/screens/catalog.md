# Tela: `/catalog`

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/catalog/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/catalog` |
| Arquivo | `src/app/catalog/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista` |

## Objetivo de produto

Governança do catálogo organizacional: **serviços**, sistemas, áreas e responsáveis — entidades reutilizadas em fluxogramas, classify e módulo Tokens.

## Layout e navegação

- Sidebar: **GOVERNANÇA → Catálogo**
- Breadcrumb: `Catálogo`
- Abas: **Serviços** (default) | **Sistemas** | **Áreas** | **Responsáveis**

## Estado e efeitos

Page thin — estado e fetch delegados aos tabs filhos.

## Dados

Cada tab chama funções de `supabase-queries` (catálogo). Ver [../components/catalog-ui.md](../components/catalog-ui.md).

## Fluxos de usuário

1. Abrir catálogo
2. Alternar aba
3. CRUD via dialogs em cada tab (criar, editar, excluir, ícones)

## Componentes filhos

- `CatalogSystemsTab`, `CatalogAreasTab`, `CatalogResponsiblesTab`
- `Tabs` (shadcn)

## APIs acionadas

| Domínio | Paths |
|---------|-------|
| Áreas catálogo | `/api/catalog/areas`, `/api/catalog/areas/{id}` |
| Sistemas | `/api/catalog/systems`, `/api/catalog/systems/{id}` |
| Responsáveis | `/api/catalog/responsibles`, `/api/catalog/responsibles/{id}` |

Ver [../api/catalog.md](../api/catalog.md).

## Edge cases

- Tab default `systems`
- Loading/empty tratados nos componentes filhos
