# Quick Task 260706-fce: Fix EACCES em /data/documents/processes

**Descrição:** Corrigir erro de permissão ao criar processo via importação de transcrição.

## Causa raiz

Container roda como `nextjs` (uid 1001). Volume Docker em `/data/documents` nasce como `root:root`, então `ensureStorageRoot()` falha com `EACCES` no primeiro upload.

## Tarefas

1. **Entrypoint Docker** — `scripts/docker-entrypoint.sh` cria `processes/` e faz `chown nextjs:nodejs` antes de dropar privilégios.
2. **Dockerfile** — Usar ENTRYPOINT como root; `runuser -u nextjs` no entrypoint.
3. **Mensagem de erro** — `ensureStorageRoot` com hint acionável em caso de EACCES.

## Verificação

- `npm test -- src/lib/storage/filesystem-storage.test.ts`
- Rebuild + redeploy Docker com volume `documents_data`
