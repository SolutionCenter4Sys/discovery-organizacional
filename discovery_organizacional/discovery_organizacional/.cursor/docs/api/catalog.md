# API — Catálogo

**Última revisão:** 2026-06-22  
**Fonte:** `src/app/api/catalog/**`

RBAC: `admin`, `analista`. Tenant via `getOrganizationId()` nas queries.

---

## Áreas — `/api/catalog/areas`

| Método | Body | Erros |
|--------|------|-------|
| GET | — | |
| POST | name, code?, color? | 409 duplicata |
| PATCH `[id]` | name?, code?, color? | 404 |
| DELETE `[id]` | — | 409 se processos vinculados (stub count=0 hoje) |

## Sistemas — `/api/catalog/systems`

| Método | Path extra | Notas |
|--------|------------|-------|
| GET | | list |
| GET | `/usage` | cross-processo |
| POST/PATCH/DELETE | `[id]` | icon_key validado |

## Responsáveis — `/api/catalog/responsibles`

| Método | Query/Body |
|--------|------------|
| GET | ?area_id= UUID |
| POST | name, email?, area_id? |
| PATCH/DELETE | `[id]` |

## Serviços — `/api/catalog/services` (v3.0 / Phase 60)

| Método | Notas |
|--------|-------|
| GET | filtros `area_id`, `tipo_servico`, `complexidade`, `ativo`, `q` |
| POST | TokenLab E2 + `system_ids`/`process_ids`; omite `custo_tokens` se Tokens OFF |
| GET/PATCH/DELETE `[id]` | DELETE = soft-delete (`ativo=false`) + auditoria |

### SLA tipado (Phase 60)

Campos no body POST/PATCH e na row:

| Campo | Tipo | Notas |
|-------|------|-------|
| `sla_valor` | `number \| null` | Inteiro > 0; par com `sla_unidade` |
| `sla_unidade` | `horas_corridas \| dias_corridos \| dias_uteis \| null` | Sem `horas_uteis` |
| `sla_text` | `string \| null` | Notas livres (legado) |

Invariante: ambos `sla_valor`/`sla_unidade` null **ou** ambos preenchidos. Par incompleto → 400 PT.

Auditoria: mudanças entram no `catalog_service_audit` via action genérica `update` (`before_json`/`after_json`). Sem evento `sla_changed`.

### Entregáveis (Phase 61)

| Método | Path |
|--------|------|
| GET/POST | `/api/catalog/services/[id]/deliverables` |
| PATCH/DELETE | `/api/catalog/services/[id]/deliverables/[deliverableId]` |
| POST reorder | body `{ ordered_ids: string[] }` no collection |

Campos: `nome`, `descricao`, `metrica`, `unidade`, `custo_tokens`, `sla_*` opcional (herda serviço se vazio), `sort_order`.
SoT: tabela `catalog_service_deliverables`. `entregavel_valor` no serviço é legado.

### Formulário de qualificação (Phase 62)

| Campo | Tipo | Notas |
|-------|------|-------|
| `qualification_schema` | `QualificationField[]` | JSONB; tipos `text\|select\|boolean\|number` |
| `perguntas_qualificacao` | `string[]` | Legado; espelhado a partir dos labels do schema |

`QualificationField`: `{ id, type, label, required, options? }` (`options` só para `select`).

Na criação de demanda Tokens (`POST /api/tokens/demands`): body opcional `qualification_answers` (`Record<fieldId, value>`). Snapshot em `qualification_schema_snapshot` + flag soft `qualification_incomplete` (não bloqueia create/transições).

### Subserviços (Phase 63)

| Campo | Notas |
|-------|------|
| `parent_service_id` | UUID nullable; máx. 1 nível |
| `as_group` | POST/PATCH: raiz sem P/M/G |
| `complexidade` | null em agrupador; P/M/G em folhas/filhos |
| GET `?parent_id=` / `?roots_only=true` | filtros |

Classify: `requires_triage` + `triage_children` quando match é pai com filhos.
Tokens: `service_id` deve ser executável (sem filhos); custo = filho → pai → body; SLA com herança do pai.

## Classify — `POST /api/catalog/classify`

Hybrid FTS+vector → gpt-4o; status `matched` \| `needs_clarification` \| `no_match` \| `out_of_scope`; anti-hallucination; persiste `catalog_classify_events`.

Ver [../lib/db/catalog-auth-rbac.md](../lib/db/catalog-auth-rbac.md).
