# Spike Manifest

## Idea

Validar a viabilidade de um **extractor vetorial de PDF** para fluxogramas exportados do Miro via HeadlessChrome/Skia (`%PDF` com `/Producer (Skia/PDF)`). O objetivo é substituir o caminho atual (raster → gpt-4o vision) por parsing geométrico determinístico, com fallback híbrido para visão — espelhando o padrão `svg-hybrid.ts`.

Contexto: PDFs vetoriais Miro perdem semântica de forma (tudo vira operadores de path); comentários, caixas de texto e notas devem ser **ignorados**; fidelidade topológica do **fluxo** (sequência, nós, condições, múltiplos finais) é prioridade sobre conformidade BPM.

## Requirements

- **Fidelidade do fluxo** — reproduzir sequência, nós e arestas do diagrama original; não inventar nem omitir passos conectados.
- **Ignorar ruído visual** — comentários, caixas de texto soltas, notas adesivas e legendas fora de retângulos/losangos/início/fim não entram no grafo.
- **Semântica BPM opcional** — fluxos fora do padrão são aceitos; condições vazias e múltiplos finais são válidos.
- **Híbrido com fallback** — vetor-primeiro → `computeParserConfidence` → visão se confiança < 0,8 (mesmo contrato do SVG).
- **Contrato ImportGraph** — saída compatível com `validateTopology → graphToReactFlow` existente.
- **Node.js 20** — deve rodar no Docker standalone sem binários externos (preferir `pdfjs-dist` sobre poppler/MuPDF).

## Spikes

| # | Name | Type | Validates | Verdict | Tags |
|---|------|------|-----------|---------|------|
| 001 | pdfjs-operator-probe | standard | Given PDF vetorial Skia, when pdfjs getOperatorList+getTextContent in Node, then paths/text are extractable with coordinates | VALIDATED | pdfjs, feasibility |
| 002 | path-geometry-classifier | standard | Given closed paths from PDF operators, when classifyPathGeometry runs, then rectangle/rhombus/ellipse are distinguished | VALIDATED | geometry, classifier |
| 003 | pdf-vector-extractor-proto | standard | Given vector PDF with noise, when hybrid extractor runs, then ImportGraph preserves flow topology and filters annotations | INVALIDATED (PDFs Skia reais) | e2e, fidelity, noise-filter |
| 004 | fidelity-comparison | comparison | Given 4 PDFs Miro/Skia, when all extractors compared, then best approach identified | VALIDATED | comparison, bezier, vision |
| 005 | layered-bpmn-import | standard | Given PDF denso com faixas+textos, when import em camadas, then fluxo+lanes+anotações separados | PARTIAL | vision, lanes, annotations, gap |

## Requirements (atualizado 2026-06-22 — pedido ORG)

- **Camadas separadas** — fluxo executável (canvas) ≠ faixas (swimlanes) ≠ textos de apoio (comentários/metadados).
- **Não descartar textos** — blocos laterais, RESPONSÁVEL, CATÁLOGO etc. armazenados mesmo que não virem nó.
- **Paridade com explicação BPMN** — vision enriquecida ou híbrido quando vetor só captura faixas de texto.
- *(Legado spikes 001–004)* Fidelidade do fluxo, híbrido, contrato ImportGraph — **estender** com `lanes?` e `annotations?`.
