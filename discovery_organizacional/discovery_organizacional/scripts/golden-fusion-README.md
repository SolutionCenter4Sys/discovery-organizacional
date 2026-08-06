# Golden Fusion Harness — Orchestra

Guia para a equipe ORG re-testar a extração do diagrama **Account Plan** (`003 Negócios (1).pdf`) sem depender do Vitest em caminhos com acento.

## Propósito

O script `golden-fusion.mjs` permite **iteração rápida** de prompt e lógica de fusão visão×texto. Ele roda em Node puro, carrega `OPENAI_API_KEY` do `.env` automaticamente e grava o resultado em `.planning/golden-output.json`.

Use-o para **diagnóstico e experimentação**. O caminho **canônico** para gerar o golden commitado no repositório é o runner Vitest (ver abaixo).

## Comandos

```bash
# Modo strips (padrão — 4 faixas horizontais)
node scripts/golden-fusion.mjs "C:\caminho\003 Negócios (1).pdf" strips

# Modo single (página inteira rasterizada)
node scripts/golden-fusion.mjs "C:\caminho\003 Negócios (1).pdf" single
```

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|----------|-------------|-----------|
| `OPENAI_API_KEY` | Sim | Lida do `.env` na raiz do projeto se não estiver no shell |
| `GOLDEN_FUSION_WRITE_FIXTURE` | Não | Defina `1` para gravar também `src/lib/import/__fixtures__/003-negocios-account-plan.draft.json` |

Exemplo com saída para fixture:

```bash
GOLDEN_FUSION_WRITE_FIXTURE=1 node scripts/golden-fusion.mjs "C:\...\003 Negócios (1).pdf" strips
```

## Saídas

- **Padrão:** `.planning/golden-output.json` (grafo + metadados de fusão)
- **Opcional (`GOLDEN_FUSION_WRITE_FIXTURE=1`):** `src/lib/import/__fixtures__/003-negocios-account-plan.draft.json`

## Harness vs pipeline de produção

O cabeçalho de `scripts/golden-fusion.mjs` lista as **DIVERGÊNCIAS** em relação a `extractGraphFromPdfFusion` (`src/lib/import/extractors/pdf-fusion.ts`):

1. Pipeline próprio strips/single — não chama o extrator de produção
2. Saída em `.planning/`, não diretamente em `__fixtures__/`
3. Limpeza local de nós espúrios (stop-set) em vez de `validate-topology` + normalizer
4. Sem suporte a `annotations[]`
5. Mesma lib `pdf-to-img` da produção

**Não substitua** o pipeline de produção pelo harness para validar regressão CI.

## Caminho canônico do golden (GOLDEN_EXTRACT)

Para gerar o draft que será promovido a golden commitado:

```bash
GOLDEN_EXTRACT=1 IMPORT_FIXTURE_PDF_PATH="C:\...\003 Negócios (1).pdf" OPENAI_API_KEY=sk-... npm test src/lib/import/fidelity/extract-golden-draft.runner.test.ts
```

Isso usa `extractGraphFromPdf` (produção) e grava `003-negocios-account-plan.draft.json`.

## Promoção manual draft → golden

1. Abrir o draft gerado (runner Vitest ou `GOLDEN_FUSION_WRITE_FIXTURE=1`)
2. Revisar contra o PDF fonte: ≥18 nós, 3 prospecções, gateway Qualificação (Não/Sim), gateway Gerar proposta?
3. Corrigir labels/tipos/arestas divergentes (geometria prevalece: retângulo→action, losango→decision, elipse→marco)
4. Salvar como `src/lib/import/__fixtures__/003-negocios-account-plan.golden.json`
5. Garantir `meta.curatedBy` com nome do analista ORG (não `draft-extract` nem `ORG-synthetic`)

O PDF fonte **não** entra no git — apenas o JSON curado.
