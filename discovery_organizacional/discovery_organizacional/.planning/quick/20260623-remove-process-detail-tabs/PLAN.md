---
slug: remove-process-detail-tabs
created: 2026-06-23
---

# Remover abas TO-BE, Gravação, Chat e Pipeline da tela de detalhe do processo

## Escopo

- Remover `TabsTrigger` e `TabsContent` de pipeline, tobe, recording e chat em `src/app/processes/[id]/page.tsx`
- Limpar imports e estado não utilizados (`recordingAnalysis`, componentes removidos)
- Atualizar `.cursor/docs/screens/process-detail.md`

## Fora de escopo

- Remover componentes/APIs subjacentes (`ProcessToBe`, `ScreenRecorder`, etc.) — permanecem no codebase
- Alterar stepper ou steps Quick Scan / Deep Discovery
