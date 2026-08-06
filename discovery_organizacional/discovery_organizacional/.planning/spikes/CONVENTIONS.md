# Spike Conventions

Patterns established in the PDF vector extractor spike session (2026-06-22).

## Stack

- **Runtime:** Node.js 20+ (mesmo do projeto)
- **PDF parsing:** `pdfjs-dist@4.10.38` (devDependency) — `legacy/build/pdf.mjs`
- **Runner spike:** `npx tsx` para scripts `.ts` / imports cruzados entre spikes
- **Testes spike:** Vitest com `--testTimeout=60000` para cold start do pdfjs

## Structure

```
.planning/spikes/
  MANIFEST.md
  fixtures/pdfs/          ← PDFs reais do usuário para batch
  NNN-name/
    README.md             ← frontmatter YAML + investigation trail
    *.ts / *.mjs          ← código do experimento
  CONVENTIONS.md
```

## Patterns

- **Híbrido vetor-primeiro:** espelhar `svg-hybrid.ts` — extrair geometria, score de confiança, fallback visão
- **Filtro de ruído:** `filterMainFlowComponent()` — maior componente conexo; ignora comentários/caixas órfãs
- **Fidelidade > BPM:** labels vazios, múltiplos finais, fluxos fora do padrão são válidos
- **Forensic output:** JSON reports (`probe-report.json`, `extract-report.json`, `batch-reports/`)

## Tools & Libraries

| Package | Version | Use |
|---------|---------|-----|
| pdfjs-dist | 4.10.38 | getOperatorList + getTextContent |
| jspdf | 2.5.2 (projeto) | PDF sintético para spike 001 |
| tsx | via npx | executar spikes TypeScript |

**Evitar no build:** poppler/MuPDF binários — preferir pdfjs puro até prova de insuficiência.

**pdfjs gotcha:** `constructPath` args = `[[ops], [coords], [bbox?]]`; retângulos Skia usam `h` negativo.
