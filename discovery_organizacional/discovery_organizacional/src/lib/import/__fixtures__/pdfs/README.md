# PDFs de regressão — import vetorial Miro

Os arquivos **não** entram no Git (`.gitignore`). Copie os PDFs exportados do Miro para esta pasta **ou** aponte `IMPORT_FIXTURE_PDFS_DIR` para o diretório onde eles estão (ex.: `Downloads`).

## Arquivos esperados

| Arquivo | ID no manifest |
|---------|----------------|
| `003 Negócios (1).pdf` | `003-negocios-paren` |
| `003 Negócios 1.pdf` | `003-negocios-1` |
| `004 Solution Center (1) (1).pdf` | `004-solution-center` |
| `009 Delivery (1).pdf` | `009-delivery` |

## Comandos

```bash
# Regressão vetorial (sem OpenAI) — Vitest
npm run test:pdf-regression

# Relatório completo híbrido (vetor + vision fallback) — requer OPENAI_API_KEY
npm run regression:pdf-import

# Diretório alternativo aos PDFs
set IMPORT_FIXTURE_PDFS_DIR=C:\Users\...\Downloads
npm run test:pdf-regression
```

Limites mínimos: `../pdf-vector-regression.manifest.json`.
