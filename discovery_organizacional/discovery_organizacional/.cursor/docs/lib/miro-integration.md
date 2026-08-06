# Integração Miro

**Última revisão:** 2026-06-23  
**Fontes:** `src/lib/miro/*`, `src/lib/miro/normalizer.ts`

> **Status:** integração **BETA** — temporariamente **desabilitada** via `MIRO_FEATURE_TEMPORARILY_DISABLED` em `src/lib/miro/feature.ts`. UI exibe badge BETA; APIs retornam 503; cliques não disparam OAuth/import.

---

## Módulos

| Arquivo | Responsabilidade |
|---------|------------------|
| `feature.ts` | Flag `isMiroFeatureEnabled()`, mensagem de indisponibilidade |
| `config.ts` | Env vars, `isMiroConfigured()` |
| `oauth.ts` | buildAuthorizeUrl, exchangeCode, persist token |
| `client.ts` | REST `fetch` → api.miro.com/v2 |
| `normalizer.ts` | Facade: `normalizeMiroFrame` → adapter + normalizer |

## Fluxo import

1. OAuth → token em `miro_oauth_tokens`
2. User picks board/frame (`miro-picker.tsx`)
3. `POST .../import-miro` → items HTML → `miroItemsToImportGraph` → `graphToReactFlow` → `appendFlowchartVersion`
4. Mermaid derivado via `reactFlowToMermaid`

**Invariante:** mesmo pipeline ImportGraph que PDF/SVG — ver [import/normalizer.md](import/normalizer.md).

SDK `@mirohq/miro-api` declarado mas **não importado** — HTTP direto.

Ver [../api/miro.md](../api/miro.md).
