# Referência — Deploy Easypanel

## Mapeamento branch ↔ ambiente

| Deploy alvo | Branch git | `APP_ENV` no Easypanel | URL | Projeto / Serviço |
|-------------|------------|------------------------|-----|-------------------|
| `hml` | `dev` | `HML` | https://discovery.organizacional.dev.gvpi7k.easypanel.host/ | `automacoes_inteligentes` / `discovery_organizacional_dev` |
| `prd` | `main` | `PRD` | https://discovery-organizacional.gvpi7k.easypanel.host/ | `automacoes_inteligentes` / `discovery_organizacional` |

O Easypanel faz `docker compose up` / rebuild da imagem a partir do repositório configurado no serviço. O webhook apenas **dispara** esse processo; não envia código.

## Configuração

1. Copie `.cursor/deploy/environments.example.json` → `environments.local.json`
2. Preencha `webhookUrl`, `panelProject` e `panelService` de cada ambiente
3. `environments.local.json` está no `.gitignore` — nunca commitar
4. Configure MCP para logs de build — ver [MCP-SETUP.md](../../deploy/MCP-SETUP.md)

## Setup MCP (logs de build)

### Passo a passo

1. **Token:** Easypanel → USER → Autenticação ou SERVER → Usuários
2. **Credenciais MCP:** copie `easypanel-mcp.env.example` → `easypanel-mcp.env` e preencha `EASYPANEL_URL` + `EASYPANEL_TOKEN`
3. **Projeto:** `.cursor/mcp.json` carrega o `.env` via `envFile` (sem segredos no JSON)
4. **Reiniciar** o Cursor
5. **Smoke test:** `list_projects` → `inspect_service` → `get_build_logs`

### Ferramentas MCP no fluxo de deploy

| Ferramenta | Fase | Uso |
|------------|------|-----|
| `list_projects` | Setup / 5 | Validar `panelProject` |
| `inspect_service` | Setup / 5 | Validar `panelService` HML e PRD |
| `get_build_logs` | 5 | Poll pós-webhook; debug de falha de build |
| `list_actions` | 5 | Status do último deploy |
| `get_action` | 5 | Detalhe de action específica |
| `get_service_logs` | 6/7 | Runtime: migration, crash, env |

Pacote: [easypanel-mcp-server](https://github.com/helbertparanhos/easypanel-mcp-server) via `npx -y easypanel-mcp-server`.

## Pipeline de build (Dockerfile)

Ordem no stage `builder`:

1. `npm ci`
2. `npm run test:regression` — Vitest + PDF golden + protocolo UC
3. `npm run lint`
4. `npm run build` — Next.js standalone

Boot do container (`ENTRYPOINT ["node", "scripts/docker-boot.mjs"]`, sem shell):

1. `mkdir` do volume de documentos
2. `seed-org-once.mjs`
3. `migrate.mjs`
4. `node server.js` (porta 3000)

Qualquer falha em 2 ou 3 encerra o processo com exit 1 — o container reinicia em loop
e **não** serve tráfego. `HEALTHCHECK` bate em `/api/health` a cada 30s.

Tempos típicos: gate local 2–5 min; build Easypanel 5–15 min conforme cache.

## Scripts

| Comando | Descrição |
|---------|-----------|
| `npm run deploy:gate` | Só gate (regression + lint) |
| `npm run deploy:hml` | Gate + webhook HML + verify |
| `npm run deploy:prd` | Gate + webhook PRD + verify |
| `npm run deploy:both` | HML completo, depois PRD |
| `npm run deploy:check:prd` | Health check pontual (60s) — use para conferir se PRD está no ar |
| `node scripts/deploy/trigger-deploy.mjs --env hml` | Só webhook |
| `node scripts/deploy/verify-deploy.mjs --env prd --timeout-ms=900000` | Poll com timeout custom |

A fase de build logs (MCP) é executada pelo agente na skill — não há script Node dedicado.

## Troubleshooting

### Gate falha (test:regression)

- Ler qual etapa falhou no output (`Unit`, `PDF import`, `Protocolo UC`)
- Corrigir código e `npm run deploy:gate` antes de qualquer webhook

### Gate falha (lint)

- `npm run lint` isolado para ver arquivos
- Corrigir e repetir gate

### Webhook HTTP 4xx/5xx

- Confirmar URL em `environments.local.json`
- Testar conectividade: painel Easypanel em `http://20.106.177.47:3000` acessível da máquina que dispara

### Build logs (MCP) com erro

1. Ler últimas linhas retornadas por `get_build_logs`
2. Se ambíguo: `list_actions` + `get_action` no deploy corrente
3. Reproduzir localmente: `docker build -t orchestra-test .`
4. Corrigir e repetir gate → push → trigger → MCP → verify

### MCP indisponível ou 401

- Confirmar que `.cursor/deploy/easypanel-mcp.env` existe e o token está correto
- Reiniciar Cursor após editar o `.env`
- Ver [MCP-SETUP.md](../../deploy/MCP-SETUP.md)

### Verify timeout (app não sobe)

1. `get_service_logs` via MCP (migration, `ORG_ID`, crash)
2. Reproduzir build local:

   ```bash
   docker build -t orchestra-test .
   ```

3. Se build local falhar → mesma causa do Easypanel; corrigir e redeploy
4. Se build local passar → logs de build/container no Easypanel (MCP ou painel)

### Container sobe e cai (runtime)

| Sintoma | Causa comum | Ação |
|---------|-------------|------|
| Erro migration | SQL pendente ou conflito | `npm run migrate` local contra DB de HML; revisar `db/migrations/` |
| `ORG_ID` ausente | Catálogo Phase 4 | Configurar `ORG_ID` no `.env` do Easypanel |
| `DATABASE_URL` inválida | Credencial/SSL | Checar `DATABASE_SSL=true` em produção |
| EACCES `/data/documents` | Permissão volume | `docker-entrypoint.sh` deve rodar como root antes de `nextjs` |
| OpenAI/S3 ausente | Env incompleta | Variáveis obrigatórias no painel |

### HML sem faixa "HOMOLOGAÇÃO"

- `APP_ENV` deve ser `HML` no Easypanel (não `PRD`)
- Rebuild após alterar env pode exigir restart do serviço

### PRD com cookie de sessão

- `APP_ENV=PRD` ativa cookie `Secure` — login só funciona em HTTPS (ok nos domínios easypanel.host)

### Container não sobe — `runc create failed` (overlay corrompido)

**Incidente 2026-07-30:** PRD ficou 8 dias fora do ar. Build reportava `Success`,
o container morria no mesmo segundo e ninguém percebeu porque nenhum verify rodou.

Sintomas no build log, logo após `frontend-1 Starting`:

```
Error response from daemon: failed to create task for container:
  ... runc create failed: unable to start container process:
  exec: "/bin/sh": stat /bin/sh: no such file or directory
```

O binário varia (`/bin/sh`, `/bin/sleep`, `/usr/bin/sh`, `node`). O padrão é sempre
o mesmo: **o build valida o arquivo (`RUN test -x ...` passa) e o runc não o encontra
no start.** Não é bug de código — é o storage Docker do host servindo layers quebradas.

Diagnóstico rápido:

| Evidência | Como obter |
|-----------|------------|
| Action `status: error` | `list_actions` / `get_action` |
| Container ausente | `list_containers` → só o `minio` aparece |
| `die` no mesmo segundo do `start` | `get_docker_events` |
| Mensagem do runc | `get_build_logs`, últimas linhas |

Correção (nessa ordem):

1. Bump do `ARG RUNNER_CACHE_BUST` no `Dockerfile` — força rebuild do stage runner
2. Se persistir, **prune no host** (SSH ou `settings/systemPrune` no painel):

   ```bash
   docker system prune -af
   ```

3. Redeploy. Se ainda falhar, hotfix temporário: apontar `image:` do `frontend`
   para a imagem saudável do outro ambiente (`..._dev-frontend`) com
   `pull_policy: never`, restaurar o app, e só depois voltar ao `build:`.

Prevenções já no repositório:

- `ENTRYPOINT ["node", "scripts/docker-boot.mjs"]` — sem shell no caminho de boot
- `HEALTHCHECK` via `scripts/healthcheck.mjs` (node puro, sem `curl`/`sh`)
- `verify-deploy.mjs` aborta em `action.status === "error"` sem esperar o timeout

### Env com `$` no valor (Compose interpola)

Warning no build: `The "pr3SY" variable is not set. Defaulting to a blank string.`

Compose interpola `$VAR` dentro do `.env` gerado pelo painel. Um `SESSION_SECRET`
com `$` é silenciosamente truncado — sessões inválidas sem erro visível.

Escape com `$$` no painel: `...E9$$pr3SY&Pw`. Vale para qualquer env com `$`.

## Limitações

- Webhook: resposta HTTP imediata ≠ deploy concluído
- MCP readonly: não dispara deploy (`deploy_service` bloqueado); webhook permanece o gatilho
- Não há monitoramento contínuo externo — `npm run deploy:check:prd` cobre o check pontual

## Comandos manuais de fallback

```bash
# Gate apenas
npm run deploy:gate

# Disparar sem gate (emergência — use com cautela)
node scripts/deploy/deploy.mjs --env hml --skip-gate

# Só verificar se app já está no ar
node scripts/deploy/verify-deploy.mjs --env prd

# Push manual (repo raiz Área - Automação)
git push origin dev    # HML
git push origin main   # PRD
```
