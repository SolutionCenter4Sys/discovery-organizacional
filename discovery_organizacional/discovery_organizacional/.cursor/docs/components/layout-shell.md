# UI — Layout e Shell

**Última revisão:** 2026-06-22  
**Fontes:** `src/components/layout/*`, `src/app/layout.tsx`

---

### AppShell (`app-shell.tsx`)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Layout autenticado: sidebar, header, breadcrumbs, logout |
| Gate | Alinhado com proxy — bypass `/login`, `/d/*` |
| Breadcrumbs | `BREADCRUMB_MAP` + paths dinâmicos areas/processes/chat |
| Mobile | Sheet sidebar |

### Sidebar (`sidebar.tsx`)

Seções: Dashboard | COLETA (Áreas, Processos) | GOVERNANÇA | ANÁLISE | DECISÃO | Configurações

### HomologacaoBadge

Server component — faixa HML quando `APP_ENV=HML`.

### Toaster

`sonner` para toasts globais.
