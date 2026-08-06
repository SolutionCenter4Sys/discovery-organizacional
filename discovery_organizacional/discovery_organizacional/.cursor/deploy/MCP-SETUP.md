# Setup MCP Easypanel — Orchestra

Guia de onboarding para consultar logs de build via MCP durante `/easypanel-deploy`.

## 1. Credenciais MCP

Copie [`easypanel-mcp.env.example`](easypanel-mcp.env.example) → `easypanel-mcp.env` (gitignored) e preencha:

| Variável | Valor |
|----------|-------|
| `EASYPANEL_URL` | `http://20.106.177.47:3000` (sem barra final) |
| `EASYPANEL_TOKEN` | token de API do Easypanel |

O [`.cursor/mcp.json`](../mcp.json) carrega esse arquivo via `envFile` — não coloque o token no `mcp.json`.

## 2. Gerar API token (se ainda não tiver)

1. Abra `http://20.106.177.47:3000`
2. **USER → Autenticação** ou **SERVER → Usuários** → gerar token de API
3. Alternativa via curl: ver [reference.md](../skills/easypanel-deploy/reference.md)

## 3. Reiniciar o Cursor

Reinicie o Cursor para o servidor `easypanel-mcp` aparecer em **Customize → MCP** (toggle habilitado).

Se falhar: **Output** (`Ctrl+Shift+U`) → **MCP Logs**.

## 4. Configurar projeto/serviço por ambiente (deploy)

Copie [`environments.example.json`](environments.example.json) → `environments.local.json` (gitignored) e preencha `webhookUrl`, `panelProject` e `panelService`.

| Ambiente | `panelProject` | `panelService` | Branch |
|----------|----------------|----------------|--------|
| HML | `automacoes_inteligentes` | `discovery_organizacional_dev` | `dev` |
| PRD | `automacoes_inteligentes` | `discovery_organizacional` | `main` |

## 5. Smoke test

Peça ao agente:

```
Liste os projetos Easypanel e confirme panelProject/panelService em environments.local.json
```

## Troubleshooting

| Sintoma | Ação |
|---------|------|
| MCP não aparece | Reiniciar IDE; confirmar que `easypanel-mcp.env` existe |
| HTTP 401 | Regenerar token; atualizar `EASYPANEL_TOKEN` no `.env` |
| `Input validation failed` | Painel ≥ 2.31 — adicionar `EASYPANEL_API_FLAVOR=rpc` no `.env` |
| `get_build_logs` vazio | Aguardar ~30s após webhook |

## Referência

- Skill de deploy: [`.cursor/skills/easypanel-deploy/SKILL.md`](../skills/easypanel-deploy/SKILL.md)
- Pacote MCP: [easypanel-mcp-server](https://github.com/helbertparanhos/easypanel-mcp-server)
