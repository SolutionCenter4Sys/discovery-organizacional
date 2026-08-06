# Phase 60: Catálogo — SLA por serviço - Research

**Researched:** 2026-07-31
**Domain:** Catálogo de serviços + Tokens demands (SLA tipado, exibição, estouro informativo)
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** SLA é **informativo + indicador de estouro** na UI da demanda. Não bloqueia nem altera status na FSM de tokens.
- **D-02:** Fora de escopo: chargeback, ITSM externo, severidade P1/P2.
- **D-03:** Campos tipados: `sla_valor` + `sla_unidade` (ex.: horas úteis / dias corridos — planner fecha enum) + `sla_text` opcional para notas.
- **D-04:** Migrar/legado: `sla_text` existente permanece; novos campos tipados podem ser null até o analista preencher.
- **D-05:** Um SLA por serviço nesta fase (UI só no serviço “pai”).
- **D-06:** Modelo deve **preparar herança** para subserviço (999.4 / Phase 63) — ex. filho pode sobrescrever ou herdar; sem UI de override nesta fase.
- **D-07:** Usar `catalog_service_audit` existente (update genérico). Sem evento dedicado `sla_changed`.

### Claude's Discretion
- Enum exato de `sla_unidade` e como calcular “estouro” (clock start: criação da demanda? status `em_andamento`?) — escolher o mais simples e documentar.
- Snapshot do SLA na demanda no momento da abertura vs. sempre ler o serviço atual — preferir snapshot se evitar mudança retroativa silenciosa; discretionary.

### Deferred Ideas (OUT OF SCOPE)
- Regra FSM / bloqueio por SLA
- SLA por complexidade P/M/G no mesmo serviço
- UI de override de SLA no subserviço (999.4 / Phase 63)
- Evento de audit dedicado `sla_changed`
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SLA-01 | Analista cadastra SLA tipado no serviço (`sla_valor` + `sla_unidade` + `sla_text` opcional) | Migration `025_*` + whitelist PATCH + form em `catalog-services-tab.tsx` |
| SLA-02 | Catálogo e demanda exibem o SLA do serviço | Coluna/lista catálogo + join/snapshot na listagem de demandas Tokens |
| SLA-03 | Demanda mostra **indicador de estouro** (informativo; sem alterar FSM) | Helper puro `isSlaOverdue` + badge em `/tokens`; sem touch em `transitionTokensDemand` |
| SLA-04 | Mudanças passam por `catalog_service_audit`; modelo preparado para herança | Audit genérico já inclui `after_json`; nullable `sla_*` = contrato de herança para Phase 63/61 |
</phase_requirements>

## Summary

O catálogo já persiste `sla_text` (TEXT nullable) em `catalog_services`, com CRUD via `catalog-services-queries.ts`, rotas `/api/catalog/services`, e audit genérico `create|update|soft_delete` em `catalog_service_audit` (`before_json`/`after_json`). A UI de serviços **não** expõe SLA hoje — o formulário omite até `sla_text`. Demandas Tokens (`tokens_demands`) referenciam `service_id` opcional, mas a UI de criação em `/tokens` **não envia** `service_id`; a FSM é `criada → priorizada → executada → concluida|cancelada` — **não existe** status `em_andamento` [VERIFIED: codebase].

Esta fase adiciona campos tipados no serviço, UI de cadastro/exibição, snapshot do SLA na abertura da demanda (recomendação), e badge de estouro puramente visual. Zero impacto em `transitionTokensDemand` / ledger. Herança para subserviços (Phase 63) e entregáveis (Phase 61) fica preparada via campos nullable + helper `resolveEffectiveSla` — sem UI de override.

**Primary recommendation:** Migration `025_catalog_service_sla.sql` com `sla_valor INT` + `sla_unidade TEXT CHECK` + manter `sla_text`; enum `horas_corridas | dias_corridos | dias_uteis`; snapshot em `tokens_demands` no `createTokensDemand`; clock = `created_at`; estouro = `now > sla_due_at` e status ∉ `{concluida, cancelada}`; sem pacotes npm novos.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Persistir SLA tipado no serviço | Database / Storage | API / Backend | Colunas em `catalog_services`; queries em `catalog-services-queries.ts` |
| Validar/whitelist PATCH SLA | API / Backend | — | `ALLOWED_UPDATE_COLUMNS` + validação de enum/valor |
| Formulário cadastro SLA (catálogo) | Browser / Client | API / Backend | `catalog-services-tab.tsx` → `/api/catalog/services` |
| Auditoria de mudança de SLA | Database / Storage | API / Backend | `insertAudit` genérico já no update |
| Snapshot SLA na abertura da demanda | API / Backend | Database / Storage | Copiar campos + `sla_due_at` em `createTokensDemand` |
| Exibir SLA / badge estouro | Browser / Client | — | `/tokens` + helper puro (pode rodar client ou server) |
| Cálculo de due date / overdue | Domínio puro (`src/lib/catalog/`) | — | Sem React, sem FSM, testável com Vitest |
| Feature-gate Tokens | API / Backend | Browser / Client | Estouro só quando Tokens ON (`isTokensModuleEnabled`) |
| Herança subserviço (prep) | Database / Storage | Domínio puro | Nullable + `resolveEffectiveSla`; UI override = Phase 63 |

## Project Constraints (from .cursor/rules/)

| Rule | Directive aplicável a Phase 60 |
|------|--------------------------------|
| `database-stack.mdc` | PostgreSQL `pg` pool; SQL só em `src/lib/db/*-queries.ts`; migrations em `db/migrations/` via `npm run migrate`; nunca `@supabase/supabase-js` |
| `db-layer.mdc` | Parametrizado `$1,$2`; PATCH via whitelist; `getOrganizationId()` / `ORG_ID` |
| `api-context.mdc` | `requireAuth(req, { roles: ["admin","analista"] })`; `runtime = "nodejs"`; erros PT |
| `product-context.mdc` | Ao alterar exports/rotas/contratos API → atualizar `.cursor/docs/` (handoff + `api/catalog.md`) |
| `screens-context.mdc` | Client usa `@/lib/supabase-queries`; nunca importar `pool` |
| GSD workflow | Commits atômicos; Nyquist validation habilitada (chave ausente em config = treat as enabled) |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `pg` | ^8.20.0 (lockfile no repo) | Pool + SQL | Stack canônico do projeto [VERIFIED: package.json] |
| Next.js App Router | 16.2.4 | Route handlers `/api/catalog/services`, `/api/tokens/demands` | Já em uso [VERIFIED: package.json] |
| TypeScript | 5.x (strict) | Tipos `CatalogSlaUnidade`, campos em `CatalogService` / `TokensDemand` | Convenção do repo |
| Vitest | ^3.2.4 | Unit tests do helper de SLA e queries mockadas | Já configurado em `vitest.config.ts` [VERIFIED: package.json] |
| React 19 + shadcn `Badge` | 19.2.4 / local | Indicador de estouro na UI | `src/components/ui/badge.tsx` existe [VERIFIED: codebase] |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| — | — | — | **Nenhum pacote novo.** Cálculo de SLA é aritmética de datas + skip Sat/Sun. |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Helper puro local | `date-fns` / `luxon` / `business-days` | Dependência extra para lógica trivial; feriados BR exigem calendário externo de qualquer forma — fora de escopo |
| Live join do serviço | Snapshot na demanda | Live muda SLA retroativamente; CONTEXT prefere snapshot |
| Clock em `priorizada` | Clock em `created_at` | Priorização exige histórico de transição; `created_at` já existe e é simples |
| Status `em_andamento` | — | **Não existe** na FSM atual — não inventar status |

**Installation:** nenhuma — `npm install` não necessário para esta fase.

**Version verification:** stack existente confirmada via `package.json` / `vitest.config.ts` / migrations `020`–`024`. Próxima migration: **`025_catalog_service_sla.sql`**.

## Package Legitimacy Audit

> Nenhum pacote externo novo recomendado nesta fase.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| — | — | — | — | — | N/A | Nenhuma instalação |

**Packages removed due to slopcheck [SLOP] verdict:** none  
**Packages flagged as suspicious [SUS]:** none  

*slopcheck instalado via pip mas CLI não estava no PATH nesta sessão; irrelevante porque zero pacotes novos.*

## Discretion Recommendations (locked for planner)

### R-01 — Enum `sla_unidade`

```typescript
export type CatalogSlaUnidade =
  | "horas_corridas"
  | "dias_corridos"
  | "dias_uteis";
```

| Valor | Label UI (pt-BR) | Cálculo |
|-------|------------------|---------|
| `horas_corridas` | Horas (corridas) | `start + valor hours` (wall-clock) |
| `dias_corridos` | Dias corridos | `start + valor calendar days` |
| `dias_uteis` | Dias úteis | Pula sáb/dom; **sem feriados** (documentar limitação V1) |

**Não incluir `horas_uteis` nesta fase** — exige jornada (ex. 9–18) + fuso + feriados; complexidade sem ganho para indicador informativo. CONTEXT citou “horas úteis” como exemplo; `dias_uteis` + `horas_corridas` cobrem o uso ORG sem calendário corporativo. [ASSUMED: preferência de produto OK sem horas_uteis — confirmar só se usuário insistir]

CHECK SQL: `sla_unidade IS NULL OR sla_unidade IN ('horas_corridas','dias_corridos','dias_uteis')`.  
Invariante: se `sla_valor` preenchido → `sla_unidade` obrigatória (e vice-versa); ambos null = “SLA tipado não cadastrado” (só `sla_text` legado possível).

### R-02 — Clock start

Usar **`tokens_demands.created_at`** como início do relógio.

Motivo: FSM não tem `em_andamento`; iniciar em `priorizada` exigiria timestamp de transição (inexistente). `created_at` é estável, auditável e alinhado a “abertura da demanda”.

Pausar/parar: status `concluida` ou `cancelada` → **não** mostrar estouro (ou mostrar “encerrada” sem badge vermelho). Demais status (`criada|priorizada|executada`) elegíveis a estouro.

### R-03 — Snapshot vs live

**Snapshot na criação da demanda** quando `service_id` presente e serviço tem SLA tipado:

Colunas novas em `tokens_demands` (mesma migration ou `025` + follow-up na mesma PR):

| Coluna | Tipo | Nota |
|--------|------|------|
| `sla_valor` | INT NULL | Cópia do serviço |
| `sla_unidade` | TEXT NULL | Cópia |
| `sla_text` | TEXT NULL | Cópia (notas) |
| `sla_due_at` | TIMESTAMPTZ NULL | Pré-calculado no create |

Se `service_id` null ou serviço sem SLA tipado → todos null; UI mostra “—” / sem badge.

Exibição no catálogo: sempre lê serviço atual.  
Exibição/estouro na demanda: sempre lê snapshot da demanda (não re-join SLA do serviço).

## Architecture Patterns

### System Architecture Diagram

```text
[Analista /catalog]
        │ CRUD service (+ sla_valor, sla_unidade, sla_text)
        ▼
 POST/PATCH /api/catalog/services[/:id]
        │ requireAuth(admin|analista)
        ▼
 catalog-services-queries.ts
        ├── UPDATE catalog_services
        ├── insertAudit(action=update, before/after JSON)  ← SLA-04
        └── syncServiceSearchIndex (compose inclui SLA formatado)
                │
                ▼
         catalog_services (sla_* tipado + sla_text)

[Analista /tokens · Tokens ON]
        │ create demand (+ service_id)
        ▼
 POST /api/tokens/demands
        │
        ▼
 createTokensDemand
        ├── INSERT tokens_demands
        └── se service_id: resolveEffectiveSla(service)
              → snapshot sla_* + sla_due_at = computeDueAt(created_at, valor, unidade)

[UI demanda]
        │
        ├── mostra formatSla(snapshot)
        └── se isSlaOverdue(snapshot, now, status) → Badge "SLA estourado"
              (NÃO chama transition / NÃO altera FSM)
```

### Recommended Project Structure

```text
db/migrations/
  025_catalog_service_sla.sql          # colunas serviço + demanda + CHECKs

src/types/
  catalog.ts                           # CatalogSlaUnidade + campos CatalogService
  tokens.ts                            # snapshot fields em TokensDemand

src/lib/catalog/
  sla.ts                               # NEW: computeDueAt, isSlaOverdue, formatSla, resolveEffectiveSla
  sla.test.ts                          # NEW
  compose-service-document.ts          # incluir SLA tipado formatado na linha SLA

src/lib/db/
  catalog-services-queries.ts          # whitelist + INSERT/UPDATE campos
  tokens-queries.ts                    # snapshot no create + SELECT campos

src/app/api/catalog/services/
  route.ts + [id]/route.ts             # passar sla_* no body

src/components/catalog/
  catalog-services-tab.tsx             # inputs valor/unidade/texto + coluna lista

src/app/tokens/
  page.tsx                             # seletor service_id; badge estouro; exibir SLA

.cursor/docs/
  api/catalog.md
  integrations/agent-catalog-tickets-handoff.md
```

### Pattern 1: Whitelist PATCH + audit genérico
**What:** Adicionar `sla_valor`, `sla_unidade` a `ALLOWED_UPDATE_COLUMNS`; `sla_text` já está. `updateCatalogService` já grava `before`/`after` completos — mudanças de SLA aparecem no JSON sem evento novo.  
**When to use:** Sempre em mutations de catálogo.  
**Example:**

```typescript
// Source: src/lib/db/catalog-services-queries.ts (padrão existente)
const ALLOWED_UPDATE_COLUMNS = new Set([
  // ...existentes
  "sla_text",
  "sla_valor",
  "sla_unidade",
]);
```

### Pattern 2: Domínio puro para overdue
**What:** Funções sem I/O em `src/lib/catalog/sla.ts`.  
**When to use:** Unit tests + UI + createTokensDemand.  

```typescript
// Source: padrão domínio Orchestra (scoring-engine / mermaid-bpm)
export function computeSlaDueAt(
  start: Date,
  valor: number,
  unidade: CatalogSlaUnidade
): Date { /* ... */ }

export function isSlaOverdue(input: {
  dueAt: string | Date | null;
  status: TokensDemandStatus;
  now?: Date;
}): boolean {
  if (!input.dueAt) return false;
  if (input.status === "concluida" || input.status === "cancelada") return false;
  return (input.now ?? new Date()) > new Date(input.dueAt);
}
```

### Pattern 3: Herança preparada (D-06) sem UI
**What:** `resolveEffectiveSla(service, parent?)`: se `service.sla_valor == null` e `parent` existe → retorna SLA do parent; senão retorna do service. Nesta fase `parent` sempre `undefined` (serviços flat). Phase 63 passa o pai. Phase 61 entregáveis com SLA vazio chamam o mesmo helper no serviço.  
**When to use:** create demand, futuro override filho, entregáveis.

### Anti-Patterns to Avoid
- **Alterar `transitionTokensDemand` por SLA:** viola D-01 / TOK-04 (FSM nunca bloqueia por saldo nem por SLA).
- **Reinterpretar `sla_text` como valor tipado:** manter como notas livres (D-04).
- **Live-join do SLA do serviço na demanda:** mudança no catálogo “estoura” demandas antigas silenciosamente.
- **Instalar lib de business days:** feriados BR não resolvidos; overkill.
- **Evento `sla_changed`:** D-07 / deferred.
- **UI de override em subserviço:** Phase 63.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Auth/RBAC | Guards ad-hoc | `requireAuth(..., { roles: ["admin","analista"] })` | Padrão API |
| Audit trail | Tabela/evento SLA | `catalog_service_audit` genérico | D-07 |
| Feature flag Tokens | Flag nova | `isTokensModuleEnabled` / `assertTokensModuleEnabled` | Já gateia `/api/tokens/*` e UI |
| Badge UI | CSS custom isolado | `src/components/ui/badge.tsx` | Design system |
| Cálculo Sat/Sun | Lib externa | Loop 1–N dias no helper | ~15 linhas; testável |

**Key insight:** O valor está no contrato de dados + snapshot + UI, não em calendário corporativo nem FSM.

## Runtime State Inventory

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | `catalog_services.sla_text` (legado); sem `sla_valor`/`sla_unidade`; `tokens_demands` sem snapshot SLA | Migration ADD COLUMN nullable; sem backfill tipado; `sla_text` intacto |
| Live service config | Nenhum campo SLA em Easypanel/env além de Tokens flag | none |
| OS-registered state | None — verified by N/A (app web container) | none |
| Secrets/env vars | `TOKENS_MODULE_ENABLED` / `NEXT_PUBLIC_TOKENS_MODULE_ENABLED` (já existem) | none — badge só quando Tokens ON |
| Build artifacts | Nenhum artefato com nome SLA | none |

## Common Pitfalls

### Pitfall 1: Esquecer whitelist / body da API
**What goes wrong:** UI envia `sla_valor` mas PATCH ignora (coluna não em `ALLOWED_UPDATE_COLUMNS` / route não mapeia body).  
**Why it happens:** Padrão whitelist explícito.  
**How to avoid:** Atualizar queries + POST/PATCH routes + tipos + client `Partial<CatalogService>` juntos.  
**Warning signs:** Teste de update mock não inclui campos nos valores SQL.

### Pitfall 2: Demanda sem `service_id`
**What goes wrong:** SLA-02/03 falham porque `/tokens` cria demanda sem serviço.  
**Why it happens:** UI atual só manda title/area/custo.  
**How to avoid:** Adicionar `<select>` de serviços (filtrados por área) e passar `service_id` no `createTokensDemand`.  
**Warning signs:** Todas as demandas com `sla_due_at` null.

### Pitfall 3: Tratar “úteis” como corridos
**What goes wrong:** Badge inconsistente com expectativa do analista.  
**Why it happens:** Confusão de enum.  
**How to avoid:** Testes unitários com sexta +1 dia útil = segunda; documentar “sem feriados”.  
**Warning signs:** Teste flaky por timezone — fixar `start` em UTC ou America/Sao_Paulo documentado.

### Pitfall 4: Estouro em demanda concluída
**What goes wrong:** Badge vermelho em ticket fechado.  
**Why it happens:** Só comparar `now > due`.  
**How to avoid:** Guard de status em `isSlaOverdue`.  

### Pitfall 5: Paridade compose/search
**What goes wrong:** Classify/index fica só com `sla_text` antigo.  
**Why it happens:** `compose-service-document.ts` linha `SLA: ${sla_text}`.  
**How to avoid:** Format `SLA: 2 dias_uteis (notas…)` quando tipado presente; re-sync no update (já chama `syncServiceSearchIndex`).

### Pitfall 6: Migration número / HML
**What goes wrong:** Conflito se outra fase criar `025` em paralelo.  
**How to avoid:** Confirmar último arquivo em `db/migrations/` no execute (`024_*` atual); nome `025_catalog_service_sla.sql`.

## Code Examples

### Migration (esqueleto)

```sql
-- db/migrations/025_catalog_service_sla.sql
-- Phase 60 — SLA tipado + snapshot na demanda

ALTER TABLE catalog_services
  ADD COLUMN IF NOT EXISTS sla_valor INT
    CHECK (sla_valor IS NULL OR sla_valor > 0),
  ADD COLUMN IF NOT EXISTS sla_unidade TEXT
    CHECK (
      sla_unidade IS NULL
      OR sla_unidade IN ('horas_corridas', 'dias_corridos', 'dias_uteis')
    );

-- Ambos null ou ambos preenchidos
ALTER TABLE catalog_services
  ADD CONSTRAINT catalog_services_sla_pair_chk
  CHECK (
    (sla_valor IS NULL AND sla_unidade IS NULL)
    OR (sla_valor IS NOT NULL AND sla_unidade IS NOT NULL)
  );

ALTER TABLE tokens_demands
  ADD COLUMN IF NOT EXISTS sla_valor INT,
  ADD COLUMN IF NOT EXISTS sla_unidade TEXT,
  ADD COLUMN IF NOT EXISTS sla_text TEXT,
  ADD COLUMN IF NOT EXISTS sla_due_at TIMESTAMPTZ;

COMMENT ON COLUMN catalog_services.sla_valor IS
  'SLA tipado; NULL = não cadastrado (filho herda do pai na Phase 63)';
```

### Snapshot no create

```typescript
// Em createTokensDemand — após INSERT ou no mesmo INSERT
if (input.service_id) {
  const service = await getCatalogService(input.service_id, org);
  const effective = resolveEffectiveSla(service); // parent undefined nesta fase
  if (effective?.valor && effective.unidade) {
    const due = computeSlaDueAt(new Date(row.created_at), effective.valor, effective.unidade);
    await pool.query(
      `UPDATE tokens_demands
       SET sla_valor=$1, sla_unidade=$2, sla_text=$3, sla_due_at=$4
       WHERE id=$5`,
      [effective.valor, effective.unidade, effective.text, due.toISOString(), row.id]
    );
  }
}
```

### UI badge

```tsx
{d.sla_due_at && isSlaOverdue({ dueAt: d.sla_due_at, status: d.status }) ? (
  <Badge variant="destructive">SLA estourado</Badge>
) : d.sla_valor && d.sla_unidade ? (
  <span className="text-foursys-text-muted text-xs">
    SLA {d.sla_valor} {labelUnidade(d.sla_unidade)}
  </span>
) : null}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `sla_text` livre só descritivo | Tipado + texto notas + snapshot demanda | Phase 60 (esta) | Estouro mensurável sem FSM |
| Gap documentado no handoff (“sla_text só descritivo”) | Fechar gap tipado; enforcement FSM continua fora | Phase 60 | Atualizar handoff §12 |

**Deprecated/outdated:**
- Assumir status `em_andamento` no clock — **não existe** [VERIFIED: `src/types/tokens.ts`].
- Path canônico `999.1` — renomeado para Phase 60; herança futura é Phase 63 (ex-999.4).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Enum sem `horas_uteis` é aceitável (CONTEXT citou como exemplo) | R-01 | Usuário pode pedir jornada útil — adicionar enum depois com migração |
| A2 | Fuso implícito do Node/`TIMESTAMPTZ` basta; sem `America/Sao_Paulo` explícito no V1 | Pitfalls / sla.ts | Badge pode “virar o dia” 1h cedo/tarde; mitigar com testes em instante fixo |
| A3 | Seletor de serviço na UI Tokens está no escopo desta fase (necessário para SLA-02/03) | Pitfall 2 | Se produto quiser só API/agent criando com service_id, UI pode ser mínima |
| A4 | Pair constraint (valor↔unidade) no DB é desejável | Migration | Pode rejeitar patches parciais malformados — bom; validar também na API |

**If this table is empty:** — não aplicável; há assumptions acima.

## Open Questions (RESOLVED)

1. **Timezone de “dias úteis”** — RESOLVED: V1 em UTC do instante `created_at`; documentar; não fixar `America/Sao_Paulo` no helper.
   - What we know: DB usa `TIMESTAMPTZ`; app single-tenant BR.
   - Resolution: UTC calendar arithmetic from `created_at` (locked in plans / D-02).

2. **Demandas legadas sem snapshot** — RESOLVED: **não backfill**; só novas criações recebem snapshot/`sla_due_at`.
   - What we know: linhas existentes terão `sla_due_at` null.
   - Resolution: evita aplicar SLA novo a demandas antigas (locked in Plan 03).

3. **Exibir SLA tipado na tabela de serviços vs. só no dialog** — RESOLVED: coluna compacta `SLA` na tabela + campos no dialog (UI-SPEC S1/S2, SLA-02).
   - What we know: success criteria pede “detalhe do serviço”.
   - Resolution: coluna entre Cx e Status + form de edição (locked in Plan 02).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | build/test | ✓ | v23.8.0 (engines ≥20) | — |
| npm | scripts | ✓ | 10.9.2 | — |
| Vitest | unit tests | ✓ | ^3.2.4 | — |
| PostgreSQL + migrate | 025_*.sql | via `DATABASE_URL` / `npm run migrate` | project | Execute precisa DB acessível |
| Tokens module flag | SLA-03 UI | env-dependent | — | Sem flag: catálogo SLA ainda funciona; badge demanda N/A |

**Missing dependencies with no fallback:**
- Nenhuma para código; execução de migration requer `DATABASE_URL` no ambiente de deploy/dev.

**Missing dependencies with fallback:**
- Tokens OFF → implementar cadastro/exibição catálogo; pular badge demanda (feature-gated).

Step 2.6: external deps = Node/npm/PG/Vitest only (stack existente).

## Validation Architecture

> `workflow.nyquist_validation` ausente em `.planning/config.json` → tratado como **enabled**.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest ^3.2.4 |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run src/lib/catalog/sla.test.ts` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SLA-01 | Aceita valor+unidade; rejeita par incompleto / unidade inválida | unit (queries mock) | `npx vitest run src/lib/db/catalog-services-queries.test.ts` | ✅ estender |
| SLA-01 | Form/API persistem tipados | unit | mesmo + asserts INSERT params | ✅ estender |
| SLA-02 | `formatSla` / compose inclui tipado | unit | `npx vitest run src/lib/catalog/sla.test.ts src/lib/catalog/compose-service-document` | ❌ Wave 0 `sla.test.ts` |
| SLA-03 | `isSlaOverdue` true/false por due+status | unit | `npx vitest run src/lib/catalog/sla.test.ts` | ❌ Wave 0 |
| SLA-03 | `computeSlaDueAt` dias_uteis pula fim de semana | unit | idem | ❌ Wave 0 |
| SLA-04 | update chama audit com after contendo sla_* | unit (mock pool) | `catalog-services-queries.test.ts` | ✅ estender |
| SLA-04 | `resolveEffectiveSla` herda de parent quando filho null | unit | `sla.test.ts` | ❌ Wave 0 (prep 63) |
| — | Snapshot no createDemand | unit | `npx vitest run src/lib/db/tokens-queries.test.ts` | ✅ estender se existir |

### Sampling Rate
- **Per task commit:** `npx vitest run src/lib/catalog/sla.test.ts src/lib/db/catalog-services-queries.test.ts`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `src/lib/catalog/sla.test.ts` — covers SLA-02/03/04 (resolveEffectiveSla)
- [ ] `src/lib/catalog/sla.ts` — módulo sob teste (criar com os testes)
- [ ] Estender `catalog-services-queries.test.ts` — INSERT/UPDATE `sla_valor`/`sla_unidade` + audit payload
- [ ] Estender testes de `tokens-queries` / `api/tokens/demands` — snapshot fields
- [ ] Framework install: N/A — Vitest já no projeto

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | `requireAuth` nas rotas catalog/tokens |
| V3 Session Management | yes | cookie `sid` HMAC existente |
| V4 Access Control | yes | roles `admin`/`analista`; org via `ORG_ID` |
| V5 Input Validation | yes | CHECK SQL + validação TS enum/valor > 0; whitelist PATCH |
| V6 Cryptography | no | Sem crypto novo |

### Known Threat Patterns for catalog SLA + tokens

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| SQL injection via filtros/body | Tampering | `pool.query` parametrizado |
| Mass assignment de colunas | Tampering | `ALLOWED_UPDATE_COLUMNS` |
| Cross-tenant service_id na demanda | Elevation | `getCatalogService` scoped por `organization_id` |
| Enum inválido / valor negativo | Tampering | CHECK + throw 400 PT |
| SLA usado para bypass FSM | Elevation | Explicitamente **não** acoplar (D-01) |

## Sources

### Primary (HIGH confidence)
- `src/types/catalog.ts`, `src/types/tokens.ts` — contratos atuais
- `src/lib/db/catalog-services-queries.ts`, `tokens-queries.ts` — CRUD + FSM + audit
- `db/migrations/020_catalog_services.sql`, `023_tokens_module.sql` — schema
- `src/components/catalog/catalog-services-tab.tsx`, `src/app/tokens/page.tsx` — gaps de UI
- `.planning/phases/60-catalogo-sla-por-servico/CONTEXT.md`, `REQUIREMENTS.md`, `ROADMAP.md`
- `.planning/phases/61-.../CONTEXT.md`, `63-.../CONTEXT.md` — herança downstream
- `.cursor/docs/integrations/agent-catalog-tickets-handoff.md` — gap `sla_text` só descritivo
- `.cursor/rules/database-stack.mdc`, `db-layer.mdc`, `api-context.mdc`, `product-context.mdc`

### Secondary (MEDIUM confidence)
- N/A — domínio 100% brownfield interno; sem API de lib externa de SLA

### Tertiary (LOW confidence)
- Preferência de omitir `horas_uteis` (A1) — validar com stakeholder se necessário

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — reusa stack existente; zero pacotes novos
- Architecture: HIGH — caminhos de código e schema verificados no repo
- Pitfalls: HIGH — gaps UI (`service_id`, form SLA) confirmados por leitura direta

**Research date:** 2026-07-31  
**Valid until:** 2026-08-30 (domínio estável; revalidar se FSM Tokens ganhar status/timestamps novos)
