---
status: complete
---

# Summary: Unificar jornada de criação de processo

## O que mudou

- `src/app/areas/[id]/page.tsx`: botão "Novo Processo" redireciona para `/processes/new?campaignId={id}`; removido dialog e `createProcess` direto
- `src/app/processes/new/page.tsx`: lê `campaignId` da query string, pré-preenche área e ajusta link "Voltar"
- Docs de telas atualizados

## Resultado

Criar processo a partir da área passa pelo mesmo wizard (import / manual / IA / Miro) que `/processes/new`.
