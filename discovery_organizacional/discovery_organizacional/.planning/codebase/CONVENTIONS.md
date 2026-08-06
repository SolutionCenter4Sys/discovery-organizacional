# Coding Conventions

**Analysis Date:** 2026-06-16

## Naming Patterns

**Files:**
- **kebab-case** para módulos TypeScript/React: `use-flow-autosave.ts`, `flow-lanes-queries.ts`, `start-node.tsx`, `reactflow-to-mermaid.ts`.
- Route Handlers do App Router: sempre `route.ts` dentro de pastas que espelham a URL (`src/app/api/processes/[id]/flowchart/lanes/route.ts`).
- Páginas: `page.tsx` por rota (`src/app/compare/page.tsx`, `src/app/processes/[id]/page.tsx`).
- Tipos de domínio separados por feature: `src/types/index.ts` (core) e `src/types/flowchart.ts` (fluxograma).

**Functions:**
- **camelCase** para funções exportadas: `getCampaigns`, `callJsonAgent`, `applyDagreLayout`, `lintBpmConventions`.
- Prefixo **`use`** no nome da função para hooks: `useFlowAutosave`, `useNodeComments`, `useFlowLanes`.
- Helpers internos não exportados em **camelCase**: `slugify`, `attachScore`, `getPool`.

**Variables:**
- **camelCase** para estado, refs e parâmetros: `processId`, `lastJsonRef`, `debounceMs`.
- Constantes de configuração/lookup em **PascalCase** ou **SCREAMING_SNAKE** conforme o uso:
  - `NODE_TYPES`, `AGENT_MODEL` — registries exportados (`src/components/processes/flowchart/editor/node-types/index.ts`, `src/lib/agents/openai-client.ts`).
  - `ALLOWED_CAMPAIGN_COLUMNS`, `PROCESS_STAGE_ORDER` — whitelists e ordens de domínio (`src/lib/db/queries.ts`, `src/types/index.ts`).

**Types:**
- Enums de domínio como **union types** de string literals, não `enum` TypeScript:
  ```typescript
  export type ProcessStage = "created" | "mapped" | "assessed" | ...;
  export type CampaignStatus = "draft" | "active" | "completed" | "archived";
  ```
  Ver `src/types/index.ts`.
- **`interface`** para entidades de domínio e payloads de API locais: `Campaign`, `Process`, `PostBody` em rotas.
- **`type`** para unions, aliases e utilitários: `AutosaveStatus`, `LaneType`, `ClassValue`.
- Importe tipos com `import type { ... } from "@/types"` (ou `@/types/flowchart`).
- Reexporte submódulos de tipos via barrel em `src/types/index.ts`: `export * from "./flowchart"`.

**Components:**
- Nome do componente em **PascalCase** (`Button`, `ComparePage`, `FlowchartEditor`).
- Arquivo do componente em kebab-case alinhado ao nome (`compare/page.tsx` exporta `ComparePage` como default).

## Code Style

**Formatting:**
- **Prettier:** não detectado (sem `.prettierrc`, `prettier.config.*` ou script `format` em `package.json`).
- Estilo emerge do código existente e do ESLint Next:
  - Aspas duplas predominantes em imports de bibliotecas; semicolons opcionais (alguns arquivos como `src/lib/utils.ts` omitem).
  - Indentação de 2 espaços.
  - Separadores de seção em arquivos longos: `// ─── campaigns ───────────────────────────────────────────────` em `src/lib/db/queries.ts` e `src/lib/supabase-queries.ts`.

**Linting:**
- Ferramenta: **ESLint 9** com config flat em `eslint.config.mjs`.
- Presets: `eslint-config-next/core-web-vitals` + `eslint-config-next/typescript`.
- Comando: `npm run lint` → executa `eslint` sem argumentos extras.
- Ignores globais: `.next/**`, `out/**`, `build/**`, `next-env.d.ts`.
- `strict: true` em `tsconfig.json`.
- Path alias obrigatório para imports internos: `@/*` → `./src/*`.
- `jsx: "react-jsx"`; `moduleResolution: "bundler"`.
- `allowJs: true`, `noEmit: true` (build pelo Next).

**TypeScript:**
- Target `ES2017`; libs `dom`, `dom.iterable`, `esnext`.
- Plugin Next em `tsconfig.json` para typed routes.
- Cast defensivo em rows SQL: `row as unknown as Process` em helpers como `attachScore` (`src/lib/db/queries.ts`).

## Import Organization

**Order:**
1. Dependências externas (`react`, `next/server`, `vitest`, pacotes npm).
2. Imports internos via `@/` (`@/lib`, `@/components`, `@/types`, `@/hooks`).
3. Imports relativos locais (`./auth`, `./pool`) — comum em camada `src/lib/db/`.

**Path Aliases:**
- `@/components` → `src/components`
- `@/components/ui` → componentes shadcn
- `@/lib` → `src/lib`
- `@/hooks` → `src/hooks`
- `@/types` → `src/types`
- Prefira `@/` em vez de caminhos relativos longos (`../../../`).

**Rules:**
- Use `import type` para tipos; evite import inline de tipos em meio a valores.
- Não use barrel files amplos além de `src/types/index.ts` e índices locais (`editor/node-types/index.ts`, `edge-types/index.ts`).
- Em testes Vitest, declare `vi.mock(...)` **antes** dos imports do módulo sob teste (hoisting do Vitest). Exemplo: `src/lib/db/require-auth.test.ts`.

## Error Handling

**Patterns:**
- Envolva handlers em `try/catch`.
- Validação de body: `await req.json().catch(() => null)` e checagem explícita de campos (`body?.label?.trim()`).
- Respostas de erro padronizadas:
  ```typescript
  return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 });
  ```
  Mensagens de negócio em **português** (`src/app/api/auth/session/route.ts`).
- Auth: lance `AuthError` em `requireAuth` (`src/lib/db/require-auth.ts`); capture com `instanceof AuthError` nas rotas:
  ```typescript
  if (e instanceof AuthError) {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  return NextResponse.json({ error: String(e) }, { status: 500 });
  ```
  Ver `src/app/api/processes/route.ts`, `src/app/api/processes/[id]/flowchart/lanes/route.ts`.
- Algumas rotas usam mensagem tipada: `error instanceof Error ? error.message : "Internal server error"` (`src/app/api/chat/route.ts`).
- Rotas que usam `pg` ou agentes: declare no topo do arquivo:
  ```typescript
  export const runtime = "nodejs";
  export const dynamic = "force-dynamic";
  ```
- Funções retornam `null` ou `[]` quando não há registro — não lançam para “not found” na maioria dos casos.
- Pool: `throw new Error("DATABASE_URL não configurada")` se env ausente (`src/lib/db/pool.ts`).
- Listener obrigatório no Pool: `globalThis._pgPool.on("error", ...)` para evitar crash do processo.
- Helper interno `api<T>()` lança `Error` com status e body quando `!res.ok` (`src/lib/supabase-queries.ts`).
- Funções “get by id/slug” engolem erro e retornam `null` via `try/catch` vazio (`getCampaign`, `getCampaignBySlug` em `src/lib/supabase-queries.ts`).
- `console.error("[contexto]", err)` em falhas de persistência (`use-flow-autosave.ts`, `use-flow-draft.ts`).
- Estado de erro exposto ao usuário (`AutosaveStatus: "error"`, labels em pt-BR).
- `.catch(console.error)` ocasional em `useEffect` de fetch (`src/app/processes/new/page.tsx`) — evite em código novo; prefira tratamento com estado de erro.
- `getOpenAI()` lança se `OPENAI_API_KEY` ausente.
- `callJsonAgent` lança `Error` descritivo se JSON inválido — não retorna fallback silencioso.

## Logging

**Framework:** `console` nativo (sem Winston/Pino).

**Patterns:**
- `console.error` — falhas de API, pool PostgreSQL, autosave, export XLSX.
- `console.warn` — retries de agentes, diagnósticos de linter BPM.
- Prefixe logs de subsistema: `[pg pool]`, `[use-flow-autosave]`, `[use-flow-draft]`, `[EditorCanvas]`.
- Não logue segredos nem conteúdo de `.env`.

## Comments

**When to Comment:**
- Bloco de cabeçalho em rotas API explicando método e path (`/** GET / POST ... */` em `lanes/route.ts`, `catalog/systems/route.ts`).
- Invariantes de negócio e máquina de estados — ver também `.cursor/rules/flowchart-asis.mdc` para fluxograma.
- Separadores de seção em arquivos longos de queries.
- `eslint-disable-next-line` apenas com justificativa pontual (ex.: `react-hooks/exhaustive-deps` quando `persist` é estável).
- Use em hooks públicos, singletons e funções de layout/conversão não óbvias (`useFlowAutosave`, `getOpenAI`, `applyDagreLayout`).

**JSDoc/TSDoc:**
- Documente parâmetros de opções via `interface Options` / `interface Result` em hooks — padrão em `src/hooks/use-flow-autosave.ts`, `use-flow-lanes.ts`.
- Não exija JSDoc em CRUD simples de `queries.ts`.
- Comentários e mensagens de UI/API de negócio em **português**.
- Identificadores de código e alguns erros técnicos em **inglês** (`Internal server error`, nomes de env vars).

## Function Design

**Size:**
- Route handlers: uma responsabilidade por método HTTP; delegue para `src/lib/db/*-queries.ts` e `src/lib/agents/*`.
- Arquivos de domínio pesado (`src/lib/mermaid-bpm.ts`, `src/lib/db/queries.ts`) concentram lógica — ao estender, prefira extrair para novo módulo em `src/lib/flowchart/` ou `src/lib/db/` em vez de inflar ainda mais um único arquivo.

**Parameters:**
- Objetos de opções nomeados para hooks e agentes: `{ processId, json, debounceMs?, enabled? }`.
- SQL parametrizado sempre com `$1, $2` via `pool.query(text, values)` — nunca concatene input do usuário em SQL.
- Whitelist de colunas PATCH via `pickAllowedUpdates(body, ALLOWED_*_COLUMNS)` (`src/lib/db/queries.ts`).

**Return Values:**
- DB: `Promise<T | null>`, `Promise<T[]>`, ou `Promise<boolean>` para deletes.
- API: `NextResponse.json(data)` ou status `201` em criação.
- Agentes JSON: tipo genérico `callJsonAgent<T>` com parse estrito.

## Module Design

**Exports:**
- **Named exports** para bibliotecas, hooks, queries e componentes UI reutilizáveis.
- **Default export** apenas para páginas Next (`export default function ComparePage()`).
- Constantes de registry exportadas como `const` imutável: `NODE_TYPES`, `NODE_PALETTE`.

**Barrel Files:**
- Use com moderação: `src/types/index.ts` reexporta `./flowchart`.
- Índices locais para React Flow: `src/components/processes/flowchart/editor/node-types/index.ts`.
- Evite barrel global de `src/components` ou `src/lib`.

**Client vs Server:**
- `"use client"` em páginas e componentes com estado, efeitos, React Flow, dnd-kit.
- Server Components por padrão onde não há interatividade (ex.: `src/components/layout/homologacao-badge.tsx`).
- Dados: páginas client chamam `getX()` de `src/lib/supabase-queries.ts` (fetch para `/api/*`), não importam `pool` diretamente.
- Componha com primitivos em `src/components/ui/*` (`Button`, `Card`, `Dialog`).
- Variantes via `class-variance-authority` + `cn()` de `src/lib/utils.ts`.
- Ícones: `lucide-react`.
- Tema e tokens em `src/app/globals.css` (CSS variables, incluindo `--flow-node-*` para fluxograma).

**Layer boundaries:**

| Camada | Local | Acesso |
|--------|-------|--------|
| UI | `src/components/`, `src/app/**/page.tsx` | `@/lib/supabase-queries`, hooks |
| API | `src/app/api/` | `@/lib/db/*`, `@/lib/agents/*` |
| DB | `src/lib/db/*.ts` | apenas `pool` de `pool.ts` |
| Domínio puro | `src/lib/flowchart/`, `src/lib/mermaid-bpm.ts`, `scoring-engine.ts` | sem React, sem `fetch` |
| Tipos | `src/types/` | importados por todas as camadas |

**Prescriptive rules for new code:**
- Banco: PostgreSQL via `pg`, nunca SDK Supabase (`.cursor/rules/database-stack.mdc`).
- Fluxograma: queries só em `flowchart-queries.ts`; pipeline de 5 agentes documentado em `.cursor/rules/flowchart-asis.mdc`.
- Next.js 16: consulte `node_modules/next/dist/docs/` antes de APIs novas (`AGENTS.md`).
- Auth em rotas protegidas: `await requireAuth(req, { roles: ["admin", "analista"] })` — cobertura verificada por `src/app/api/guard-coverage.test.ts`.
- Tenant: use `getOrganizationId()` de `src/lib/org/context.ts` em queries multi-tenant de catálogo.

---

*Convention analysis: 2026-06-16*
