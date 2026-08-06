---
name: easypanel-deploy
description: >-
  Orquestra deploy do Orchestra no Easypanel (HML e PRD): gate de qualidade,
  push por branch, webhook de deploy, logs de build via MCP e verificação HTTP.
  Use quando o usuário pedir deploy, subir HML/PRD/dev/prod, corrigir falha de
  deploy Easypanel, ou disparar webhook de compose.
---

# Deploy Easypanel — Orchestra

## Regra inegociável

**Deploy só está concluído quando `verify-deploy` sai 0.**

`Success` no build log **não** é deploy concluído. Em 2026-07-30 o PRD ficou 8 dias
fora do ar com todos os builds marcados `Success` — o container morria no init e
ninguém verificou. Ver `reference.md § Container não sobe`.

Portanto:

- Nunca reporte "deploy ok" com base em webhook 200 ou build `Success`
- Nunca use `--skip-verify` em PRD (o script recusa)
- Se o verify falhar ou expirar, o resultado é **incidente**, não "provavelmente subiu"
- Terminou o deploy? Confirme com `npm run deploy:check:prd` antes de fechar a tarefa

## Ambientes

| Alvo | Branch | `APP_ENV` | URL pública | `panelService` |
|------|--------|-----------|-------------|----------------|
| `hml` | `dev` | HML | `https://discovery.organizacional.dev.gvpi7k.easypanel.host/` | `discovery_organizacional_dev` |
| `prd` | `main` | PRD | `https://discovery-organizacional.gvpi7k.easypanel.host/` | `discovery_organizacional` |

Projeto Easypanel (ambos): `automacoes_inteligentes`.

Webhooks e nomes do painel ficam em [`.cursor/deploy/environments.local.json`](../../deploy/environments.local.json) (gitignored). Template: [`environments.example.json`](../../deploy/environments.example.json).

Na primeira execução, se `environments.local.json` não existir, copie o example e preencha `webhookUrl`, `panelProject` e `panelService` de cada ambiente.

Setup MCP (credenciais locais): [`MCP-SETUP.md`](../../deploy/MCP-SETUP.md).

## Gatilhos

- "deploy dev" / "deploy hml" → alvo `hml`
- "deploy prd" / "deploy prod" → alvo `prd`
- "deploy ambos" / "deploy both" → `both` (HML primeiro, PRD só se HML ok)
- "corrigir deploy" → entrar no fix loop a partir da fase que falhou

## Workflow (7 fases)

```
- [ ] 1. Contexto
- [ ] 2. Pre-flight (gate)
- [ ] 3. Git (commit + push)
- [ ] 4. Trigger (webhook)
- [ ] 5. Build logs (MCP)
- [ ] 6. Verify (HTTP poll)
- [ ] 7. Relatório ou fix loop
```

### 1. Contexto

```bash
git status
git branch --show-current
git diff
git log -3 --oneline
```

Defina alvo: `hml` | `prd` | `both`. Repo git na raiz `Área - Automação`; app em `Projetos/discovery_organizacional`.

### 2. Pre-flight

Mesmo gate do [`Dockerfile`](../../../Dockerfile):

```bash
cd Projetos/discovery_organizacional
npm run deploy:gate
```

Se falhar: corrija **uma** causa, reexecute o gate. Não dispare webhook até passar.

### 3. Git

**Somente** quando o usuário pediu deploy explicitamente (commit + push).

| Alvo | Branch | Comando |
|------|--------|---------|
| `hml` | `dev` | `git push origin dev` |
| `prd` | `main` | `git push origin main` |
| `both` | `dev` depois `main` | push `dev` → após HML ok, merge/cherry-pick e push `main` |

Guardrails:

- Nunca commitar `.env`, `.env.local` nem `environments.local.json`.
- PRD: confirmar com o usuário antes de push em `main` se mudanças não revisadas.
- Mensagem de commit focada no *porquê*; seguir estilo do `git log`.

### 4. Trigger

```bash
node scripts/deploy/trigger-deploy.mjs --env hml
node scripts/deploy/trigger-deploy.mjs --env prd
```

Flags do orquestrador [`deploy.mjs`](../../../scripts/deploy/deploy.mjs):

- `--skip-gate` — pular pre-flight
- `--skip-push` — não fazer push (padrão do script; push fica com o agente na fase 3)
- `--skip-verify` — só disparar webhook (pula verify HTTP; **não** pula fase 5 MCP)

### 5. Build logs (MCP)

Pré-condição: servidor `easypanel-mcp` habilitado no Cursor (ver [`MCP-SETUP.md`](../../deploy/MCP-SETUP.md)).

1. Ler `panelProject` e `panelService` de `environments.local.json` para o alvo (`hml` | `prd`)
2. Se campos ausentes: chamar `list_projects` + `inspect_service` para descobrir nomes e pedir ao usuário atualizar o config local
3. Aguardar ~30s após o webhook (build precisa registrar action no painel)
4. Poll via MCP a cada 30s, timeout 10 min:
   - `get_build_logs({ projectName, serviceName })` — diagnóstico principal
   - Se status incerto: `list_actions` + `get_action` no último deploy
   - Se build concluído com erro: extrair últimas ~50 linhas e entrar no fix loop (fase 7)
   - Se build concluído com sucesso: seguir para fase 6
5. Se verify falhar depois (fase 6): `get_service_logs` para runtime (migration, `ORG_ID`, EACCES)

**Fallback se MCP indisponível:**

- Reportar: `Build logs: MCP indisponível`
- Sugerir setup em `MCP-SETUP.md` ou `docker build -t orchestra-test .` local
- Continuar com verify HTTP (comportamento legado)

### 6. Verify — obrigatório

```bash
node scripts/deploy/verify-deploy.mjs --env hml
node scripts/deploy/verify-deploy.mjs --env prd
```

Poll a cada 15s, timeout 10 min. Três sinais, todos precisam passar:

| # | Sinal | Pega o caso |
|---|-------|-------------|
| 1 | Action do painel ≠ `error` | falha de build/runc — aborta na hora, sem esperar timeout |
| 2 | Container `frontend` `running` | build `Success` mas container morre no init |
| 3 | `GET /api/health` → `status: ok` | container up mas app não alcança o banco |

Sinais 1 e 2 exigem `.cursor/deploy/easypanel-mcp.env`. Sem ele o verify avisa e
roda só o probe HTTP — cobertura reduzida, **configure as credenciais**.

Saída não-zero = incidente. Vá para a fase 7 e trate; não reporte sucesso.

### 7. Fix loop

| Falha | Ação |
|-------|------|
| Gate (test/lint) | Ler saída, corrigir, `npm run deploy:gate` |
| Webhook não-2xx | Verificar URL em `environments.local.json` |
| Build logs (MCP) com erro | Ler trecho do log; corrigir causa; repetir gate → push → trigger |
| Build logs MCP indisponível | `docker build -t orchestra-test .` ou setup MCP |
| Verify timeout/5xx | `get_service_logs` via MCP; senão `docker build` local |
| Build Docker local falha | Mesma causa que Easypanel — corrigir e repetir gate |
| Build ok, app down | `get_service_logs` via MCP; checar migration/`ORG_ID` |
| **Container nunca fica `running`** | `runc create failed` / overlay corrompido → `reference.md § Container não sobe` |
| Warning `"xxx" variable is not set` no build | `$` não escapado em env do painel → usar `$$` |

Corrija uma falha por iteração. Após correção: gate → push (se pedido) → trigger → build logs → verify.

**`both`:** se HML falhar, **não** promover para PRD.

## Comandos npm

```bash
npm run deploy:gate       # test:regression + lint
npm run deploy:hml        # gate + trigger + verify HML (MCP na skill)
npm run deploy:prd        # gate + trigger + verify PRD (MCP na skill)
npm run deploy:both       # HML completo, depois PRD
npm run deploy:check:prd  # só health check (60s) — "PRD está no ar?"
npm run deploy:check:hml
```

## Ferramentas MCP usadas

| Ferramenta | Quando |
|------------|--------|
| `list_projects` | Descobrir/validar `panelProject` |
| `inspect_service` | Validar `panelService` por ambiente |
| `get_build_logs` | Poll pós-webhook (fase 5) |
| `list_actions` / `get_action` | Status do último deploy |
| `get_service_logs` | Runtime após verify falhar |

Modo `readonly` — deploy continua via webhook, não via `deploy_service`.

## Limitações

- Webhook inicia build assíncrono; não retorna logs (fase 5 MCP cobre isso).
- MCP requer `.cursor/deploy/easypanel-mcp.env` — ver `MCP-SETUP.md`.
- Webhooks e token são segredos — não commitar, não colar em PR/issue.
- Sem `/api/health` dedicado; probe na URL pública.

## Saída esperada

```markdown
## Deploy [hml|prd|both]

- Branch: ...
- Gate: ok | falhou (detalhe)
- Push: ok | pulado
- Webhook: HTTP ...
- Build logs: ok | falhou (trecho) | MCP indisponível
- Verify: ok (status, tentativas) | timeout
- Próximo passo: ...
```

## Referência

Troubleshooting detalhado: [reference.md](reference.md)
