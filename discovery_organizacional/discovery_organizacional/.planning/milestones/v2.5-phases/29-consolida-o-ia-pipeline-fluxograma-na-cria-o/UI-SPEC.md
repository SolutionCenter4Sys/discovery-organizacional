# Phase 29 UI-SPEC — Gerar fluxograma a partir de documentos

## Fontes tab (`/processes/[id]` → step Documentos)

### CTA principal
- **Label:** Gerar fluxograma
- **Variant:** accent, size sm
- **Enabled:** `libraryDocuments.some(d => d.has_extracted_text)`
- **Disabled tooltip:** "Necessário ao menos 1 documento com texto extraído"
- **Helper text:** "{N} documento(s) pronto(s) para gerar fluxograma"

### Fluxo
1. Click → overlay progresso (etapa validate)
2. Drawer direita: título "Preview do input consolidado"
3. `ConsolidatedInputEditor` em modo localOnly
4. Seção conflitos (warning) quando `documentConflicts.length > 0`
5. Botão "Confirmar e gerar" → overlay extract → redirect `?tab=results&fitView=1`
6. Se canvas com nós: Dialog "Substituir conteúdo do canvas?"

## Fluxograma header (`ApprovedView`)

### Badge
- **Texto:** "Baseado em N documento(s)"
- **Condição:** `source_ref.fromDocuments === true`
- **Ícone:** FileText
- **Posição:** ao lado de badges de versão/Miro
