# UI — Catálogo

**Última revisão:** 2026-06-22  
**Fontes:** `src/components/catalog/*`

---

### CatalogSystemsTab

CRUD sistemas — ícone via `LucideIconPicker`, validação `icon_key`.

### CatalogAreasTab

CRUD áreas catálogo (name, code, color).

### CatalogResponsiblesTab

CRUD responsáveis com vínculo opcional a área.

Todos delegam a funções `getCatalog*` / `create*` / `update*` / `delete*` em [../client/supabase-queries.md](../client/supabase-queries.md).
