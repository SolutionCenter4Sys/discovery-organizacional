# Discovery Organizacional

Plataforma de discovery e priorização de processos para automação RPA. Permite conduzir entrevistas estruturadas (Quick Scan e Deep Discovery) via chat com IA, calcular scores de potencial de automação, FTE e ROI, e gerenciar o pipeline de automação por área.

## Stack

- **Framework**: Next.js 16 (App Router, `"use client"` para pages interativas)
- **Banco de dados**: PostgreSQL self-hosted via [`pg`](https://node-postgres.com/) Pool
- **IA**: OpenAI API (chat de descoberta e análise de documentos)
- **UI**: Tailwind CSS v4 + shadcn/ui

## Estrutura principal

```
src/
  app/               # Páginas Next.js (App Router)
  app/api/           # Route Handlers (acesso ao banco)
  components/        # Componentes React
  lib/
    db/
      pool.ts        # Pool de conexão PostgreSQL (singleton)
      queries.ts     # Todas as queries ao banco
    supabase-queries.ts  # Wrapper fetch para as API routes (nome histórico)
    scoring-engine.ts    # Cálculo de scores, FTE e ROI
    questions.ts         # Banco de perguntas do discovery
supabase/migrations/     # Legado — use db/migrations/ (ver seção Migrations)
db/migrations/           # SQLs versionados aplicados via npm run migrate
```

## Variáveis de ambiente

Crie um arquivo `.env.local` na raiz (ou `.env` para Docker Compose):

```env
# Ambiente de deploy: HML (faixa amarela) ou PRD (sem faixa, cookie Secure)
APP_ENV=HML

# PostgreSQL (obrigatório)
DATABASE_URL=postgresql://user:password@host:5432/dbname
DATABASE_SSL=true

# Auth (obrigatório em produção)
SESSION_SECRET=uma-string-secreta-com-pelo-menos-32-caracteres
ALLOWED_EMAIL_DOMAINS=foursys.com.br,outro-dominio.com

# OpenAI (chat e agentes de fluxograma)
OPENAI_API_KEY=sk-...

# Import — regressão de fidelidade (opcional local; obrigatório no CI)
IMPORT_FIXTURE_PDF_PATH=/caminho/absoluto/003 Negócios 1.pdf

# Organization (Phase 4 — após seed; ver scripts/seed-organization.sql)
ORG_ID=

# Object storage — filesystem (default) ou MinIO/S3
STORAGE_BACKEND=filesystem
DOCUMENTS_STORAGE_PATH=./data/documents

# Alternativa MinIO/S3: STORAGE_BACKEND=s3 + vars abaixo
# S3_ENDPOINT=http://localhost:9000
# S3_BUCKET=orchestra-documents
# S3_ACCESS_KEY=minioadmin
# S3_SECRET_KEY=minioadmin
```

| Variável | Uso |
|----------|-----|
| `APP_ENV` | `HML` exibe faixa "HOMOLOGAÇÃO"; `PRD` oculta a faixa e ativa cookie `Secure` |
| `DATABASE_URL` | Pool PostgreSQL e `npm run migrate` |
| `DATABASE_SSL` | `true` em produção; `false` para Postgres local sem TLS |
| `SESSION_SECRET` | HMAC do cookie `sid` (mín. 32 caracteres) |
| `ALLOWED_EMAIL_DOMAINS` | Domínios permitidos no signup (lista separada por vírgula) |
| `IMPORT_FIXTURE_PDF_PATH` | Caminho absoluto ao PDF `003 Negócios 1.pdf` para teste de regressão de import (opcional local; secret no CI) |
| `ORG_ID` | UUID da organização do deploy (single-tenant) |
| `STORAGE_BACKEND` | `filesystem` (default) ou `s3` |
| `DOCUMENTS_STORAGE_PATH` | Pasta raiz dos binários; default `./data/documents` (dev) ou `/data/documents` (Docker/prod) |
| `S3_ENDPOINT` | URL do MinIO/S3 — só quando `STORAGE_BACKEND=s3` |
| `S3_BUCKET` | Nome do bucket — só com backend `s3` |
| `S3_ACCESS_KEY` | Access key MinIO — só com backend `s3` |
| `S3_SECRET_KEY` | Secret key MinIO — só com backend `s3` |
| `S3_SKIP_VALIDATION` | `1` em dev para boot sem MinIO quando backend=s3 |

> Não defina `NODE_ENV` no `.env` — o Next.js/npm controlam isso automaticamente (`development` em `npm run dev`, `production` no build Docker).

### Filesystem (recomendado — sem MinIO)

Documentos binários ficam em `{DOCUMENTS_STORAGE_PATH}/processes/{processId}/...`; o PostgreSQL armazena apenas `file_key` e metadados. No boot, o servidor **cria a pasta automaticamente** (`ensureStorageRoot`).

Em Docker, o volume `documents_data` é montado em `/data/documents` (já configurado no `docker-compose.yml`).

### MinIO (opcional — backend S3)

Só necessário com `STORAGE_BACKEND=s3`.

```bash
docker compose up minio
```

- API S3: `http://localhost:9000`
- Console web: `http://localhost:9001` (credenciais = `S3_ACCESS_KEY` / `S3_SECRET_KEY`)

Em produção com backend S3, o servidor valida as variáveis no boot via `src/instrumentation.ts`.

> `DATABASE_SSL=false` para conexões locais sem TLS.

### Import PDF (PyMuPDF)

PDFs exportados do Miro usam extração de texto posicionado via Python (`scripts/pdf-extract-spans.py`). Em dev:

```bash
pip install -r requirements-pdf.txt
```

Variável opcional: `PDF_EXTRACT_PYTHON` (padrão `python` no Windows, `python3` no Linux). Sem PyMuPDF, o motor cai no parser vetorial pdfjs e depois visão.

### Regressão de import (Phase 4)

Testes unitários de fidelidade rodam sempre (sem OpenAI):

```bash
npx vitest run src/lib/import/fidelity
```

Teste E2E com PDF real (skip automático se env ausente):

```bash
npx vitest run src/lib/import/fidelity/003-negocios-1.integration.test.ts
```

**Curadoria golden ORG (D-07):**

1. Defina `IMPORT_FIXTURE_PDF_PATH` apontando ao PDF `003 Negócios 1.pdf`
2. `node scripts/extract-golden-fixture.mjs` — valida path e imprime comando Vitest
3. `GOLDEN_EXTRACT=1 IMPORT_FIXTURE_PDF_PATH=... OPENAI_API_KEY=... npx vitest run -t "golden extract"`
4. Revise `src/lib/import/__fixtures__/003-negocios-1.draft.json` contra o PDF
5. Promova o draft revisado → `003-negocios-1.golden.json` (substitui placeholder `ORG-synthetic`)

### Scripts de banco

```bash
npm run migrate           # aplica migrations pendentes (fresh deploy)
npm run migrate:baseline  # brownfield: marca 000–011 sem executar SQL
```

## Migrations

Os SQLs versionados ficam em `db/migrations/`. O diretório `supabase/migrations/` é legado — use `db/migrations/` para novos deploys.

**Banco novo (fresh):**

```bash
npm run migrate
```

**Brownfield** (homologação com schema 000–011 já aplicado via `psql` manual):

```bash
npm run migrate:baseline   # uma vez — marca 000–011 em schema_migrations
npm run migrate            # aplica apenas pendentes (ex.: 012+)
```

No Docker, `npm run migrate` roda automaticamente antes de `node server.js` no startup do container.

### Organization (Phase 4 — catálogo)

Ordem obrigatória antes das migrations de catálogo (017+):

1. `npm run migrate` — aplica `016_organizations.sql`
2. Executar `scripts/seed-organization.sql` no banco (psql ou cliente)
3. Copiar o UUID retornado para `.env` / `.env.local` como `ORG_ID=`
4. `npm run migrate` — aplica 017+ (áreas, sistemas, backfill)

Sem `ORG_ID` configurada, rotas de catálogo falham em runtime via `getOrganizationId()`.

## Qualidade e deploy

Antes de subir no Easypanel, o build Docker executa automaticamente:

```bash
npm run test:regression   # Vitest + PDF golden + auditoria de UCs/rotas
npm run lint
```

Se algum passo falhar, a **imagem não é gerada** e o deploy é abortado.

Em push/PR para `main`, o workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda a mesma bateria no GitHub Actions.

Detalhes: [`docs/TEST-PROTOCOL.md`](docs/TEST-PROTOCOL.md).

## Como rodar

```bash
npm install
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000).
