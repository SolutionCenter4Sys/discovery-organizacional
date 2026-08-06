---
status: complete
quick_id: 260706-fce
---

# Quick Task 260706-fce — Summary

## Problema

`EACCES: permission denied, mkdir '/data/documents/processes'` ao criar processo via importação de transcrição (rota `POST /api/processes/from-documents`).

## Causa

Container Docker roda como `nextjs` (uid 1001). Volume `documents_data` montado em `/data/documents` nasce como `root:root`, impedindo `ensureStorageRoot()` no primeiro upload.

## Correção

1. **`scripts/docker-entrypoint.sh`** — como root, cria `{DOCUMENTS_STORAGE_PATH}/processes` e `chown -R nextjs:nodejs`, depois `runuser -u nextjs`.
2. **`Dockerfile`** — `ENTRYPOINT` com script acima; processo continua não-root após init.
3. **`filesystem-storage.ts`** — mensagem de erro com hint acionável em `EACCES`.

## Verificação

- `npm test -- src/lib/storage/filesystem-storage.test.ts` — 4/4 passando
- **Deploy:** rebuild da imagem e restart do serviço no Easypanel para aplicar entrypoint

## Dev local

Se rodar fora do Docker, adicione ao `.env`:

```env
DOCUMENTS_STORAGE_PATH=./data/documents
```
