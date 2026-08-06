/**
 * Configuração do OAuth do Miro (Feature 02.08 — BETA, temporariamente desabilitada).
 *
 * Flag central: `src/lib/miro/feature.ts` (`MIRO_FEATURE_TEMPORARILY_DISABLED`).
 *
 * Variáveis de ambiente obrigatórias:
 *   MIRO_CLIENT_ID
 *   MIRO_CLIENT_SECRET
 *   MIRO_REDIRECT_URI (deve coincidir com o registrado no Miro Developer Hub)
 *
 * Escopos solicitados:
 *   boards:read — listar boards do usuário
 *   identity:read — saber o user_id correspondente no Miro
 */
export const MIRO_AUTH_URL = "https://miro.com/oauth/authorize";
export const MIRO_TOKEN_URL = "https://api.miro.com/v1/oauth/token";

export const MIRO_SCOPES = ["boards:read", "identity:read"] as const;

export function getMiroConfig() {
  const clientId = process.env.MIRO_CLIENT_ID;
  const clientSecret = process.env.MIRO_CLIENT_SECRET;
  const redirectUri = process.env.MIRO_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Miro OAuth não configurado: defina MIRO_CLIENT_ID, MIRO_CLIENT_SECRET e MIRO_REDIRECT_URI."
    );
  }

  return { clientId, clientSecret, redirectUri };
}

export function isMiroConfigured(): boolean {
  return Boolean(
    process.env.MIRO_CLIENT_ID &&
      process.env.MIRO_CLIENT_SECRET &&
      process.env.MIRO_REDIRECT_URI
  );
}
