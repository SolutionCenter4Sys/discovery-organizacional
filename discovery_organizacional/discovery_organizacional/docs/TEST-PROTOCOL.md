# Protocolo de Testes de Regressão — Orchestra

**Objetivo:** Substituir teste manual gigante pós-feature por bateria automatizada que cobre casos de uso funcionais, APIs e jornadas críticas.

**Última revisão:** 2026-07-06 · Milestone v2.8

---

## Quando executar

| Momento | Comando | Duração típica |
|---------|---------|----------------|
| **Após cada feature/PR** | `npm run test:regression` | ~2 min |
| **Antes de deploy** | Automático no `docker build` e no GitHub Actions | ~3 min |
| **Deploy manual local** | `npm run test:regression` + `npm run lint` | ~3 min |
| **Smoke E2E (opcional)** | `RUN_E2E=1 npm run test:regression` | +5 min |
| **Só protocolo UC** | `npm run test:protocol` | ~5 s |

---

## Camadas de teste

### 1. Unit + Integration (Vitest) — `npm test`

- **198 arquivos** co-located (`*.test.ts`) · **868 testes**
- Domínio puro: conversores fluxograma, import, scoring, documents
- Route handlers: mock DB/auth, assert status + contrato JSON
- Meta: `src/app/api/guard-coverage.test.ts` — ≥45 handlers com `requireAuth`
- **71/71 rotas (100%)** com `route.test.ts` co-located

### 2. Matriz de casos de uso — `src/test/use-case-matrix.ts`

- **58 casos funcionais** mapeados (UC-AUTH-01 … UC-LEGACY-01)
- Cada UC liga: persona → telas → APIs → arquivos de teste
- Auditoria: `src/test/regression-protocol.test.ts`
  - 100% dos casos **críticos** devem ter teste
  - ≥70% de todos os casos com cobertura ✓

### 3. Regressão de import PDF — `npm run test:pdf-regression`

- Golden Account Plan + topologia BPM
- Executado na bateria completa

### 4. E2E Playwright — `npm run test:e2e`

- Jornadas smoke: login, dashboard, processos, **editor fluxograma**
- Requer app rodando + credenciais:

```env
E2E_EMAIL=analista@foursys.com.br
E2E_PASSWORD=...
```

- Skip automático de testes autenticados se env ausente

---

## Gate de deploy (CI + Docker)

A imagem **não é gerada** se a regressão ou o lint falharem.

| Onde | O que roda |
|------|------------|
| **GitHub Actions** (`.github/workflows/ci.yml`) | `npm run test:regression` + `npm run lint` em push/PR para `main` |
| **Docker builder** (`Dockerfile`, stage `builder`) | Mesmo gate **antes** de `npm run build` — Easypanel aborta deploy se falhar |
| **Runtime produção** | Apenas `seed` → `migrate` → `server.js` (sem Vitest/Playwright) |

E2E Playwright **não** entra no gate de build (opcional em HML com `RUN_E2E=1`).

---

## Casos de uso por prioridade

| Prioridade | Qtd | Exemplos |
|------------|-----|----------|
| **critical** | 22 | Login, criar processo, hub discovery, editor fluxograma, import visual, dashboard, pipeline |
| **high** | 24 | RBAC, batch, chat IA fluxograma, catálogo, documentos |
| **medium** | 10 | Analytics IA, Miro, export, comparador |
| **low** | 2 | Config localStorage, redirects legados |

Lista completa: `src/test/use-case-matrix.ts`

---

## Checklist pós-feature (analista/dev)

1. `npm run test:regression` — verde
2. `npm run lint` — sem erros novos
3. Se alterou **rota API**: adicionar/atualizar `route.test.ts` co-located
4. Se alterou **fluxo crítico UI**: considerar spec em `e2e/smoke/`
5. Se novo caso de uso: registrar em `use-case-matrix.ts` + teste

---

## Gaps conhecidos (backlog)

- E2E completo do editor React Flow (drag, conexões, publish) — requer browser
- Rotas analytics com OpenAI (cross-reference, executive-report) — mock parcial
- UAT visual comentários import v2.2 — manual
- Coverage report CI (`@vitest/coverage-v8`) — não configurado

---

## Estrutura de arquivos

```
src/test/
  use-case-matrix.ts      # Matriz canônica 58 UCs
  regression-protocol.test.ts  # Auditoria de cobertura
  mock-next-server.ts     # Helpers compartilhados

e2e/smoke/
  auth.spec.ts
  dashboard.spec.ts
  flowchart-editor.spec.ts

scripts/test-regression.mjs  # Orquestrador
playwright.config.ts
```

---

## Referências

- Padrões Vitest: `.planning/codebase/TESTING.md`
- Telas (20 rotas): `.cursor/docs/screens/`
- APIs (~71 endpoints): `.cursor/docs/api/`
