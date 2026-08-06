/**
 * Helpers de OAuth do Miro (Feature 02.08).
 *
 * Fluxo:
 *  1. GET /api/miro/auth/start → buildAuthorizeUrl → redirect para o Miro
 *  2. Miro chama /api/miro/auth/callback?code=...&state=...
 *  3. exchangeCodeForToken → grava em `miro_oauth_tokens`
 *  4. Quando o token expira, refresh automático em `getValidToken`
 */
import { MIRO_AUTH_URL, MIRO_SCOPES, MIRO_TOKEN_URL, getMiroConfig } from "./config";
import { pool } from "@/lib/db/pool";

export interface MiroToken {
  access_token: string;
  refresh_token: string;
  expires_at: string;
  team_id?: string | null;
  scope?: string | null;
}

interface DbRow {
  user_id: string;
  team_id: string | null;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  scope: string | null;
}

interface RawTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  scope?: string;
  team_id?: string;
  user_id?: string;
}

export function buildAuthorizeUrl(state: string): string {
  const { clientId, redirectUri } = getMiroConfig();
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: MIRO_SCOPES.join(" "),
    state,
  });
  return `${MIRO_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForToken(code: string): Promise<RawTokenResponse> {
  const { clientId, clientSecret, redirectUri } = getMiroConfig();
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: clientId,
    client_secret: clientSecret,
    code,
    redirect_uri: redirectUri,
  });

  const res = await fetch(`${MIRO_TOKEN_URL}?${params.toString()}`, {
    method: "POST",
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Miro token exchange falhou: ${res.status} ${body}`);
  }
  return (await res.json()) as RawTokenResponse;
}

export async function refreshAccessToken(
  refreshToken: string
): Promise<RawTokenResponse> {
  const { clientId, clientSecret } = getMiroConfig();
  const params = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });
  const res = await fetch(`${MIRO_TOKEN_URL}?${params.toString()}`, {
    method: "POST",
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Miro refresh token falhou: ${res.status} ${body}`);
  }
  return (await res.json()) as RawTokenResponse;
}

export async function persistMiroToken(opts: {
  userId: string;
  token: RawTokenResponse;
}): Promise<MiroToken> {
  const { userId, token } = opts;
  const expiresAt = new Date(Date.now() + (token.expires_in - 30) * 1000);
  await pool.query(
    `INSERT INTO miro_oauth_tokens (
       user_id, team_id, access_token, refresh_token, expires_at, scope
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (user_id) DO UPDATE
        SET team_id = EXCLUDED.team_id,
            access_token = EXCLUDED.access_token,
            refresh_token = EXCLUDED.refresh_token,
            expires_at = EXCLUDED.expires_at,
            scope = EXCLUDED.scope,
            updated_at = now()`,
    [
      userId,
      token.team_id ?? null,
      token.access_token,
      token.refresh_token,
      expiresAt.toISOString(),
      token.scope ?? null,
    ]
  );
  return {
    access_token: token.access_token,
    refresh_token: token.refresh_token,
    expires_at: expiresAt.toISOString(),
    team_id: token.team_id ?? null,
    scope: token.scope ?? null,
  };
}

/**
 * Devolve o token vigente do usuário, fazendo refresh quando expirou.
 * Retorna `null` quando não há token cadastrado (frontend deve mostrar
 * o botão de "Conectar Miro").
 */
export async function getValidToken(userId: string): Promise<MiroToken | null> {
  const { rows } = await pool.query<DbRow>(
    `SELECT user_id, team_id, access_token, refresh_token, expires_at, scope
       FROM miro_oauth_tokens
      WHERE user_id = $1
      LIMIT 1`,
    [userId]
  );
  const row = rows[0];
  if (!row) return null;

  const now = Date.now();
  const exp = new Date(row.expires_at).getTime();
  if (exp - now > 60_000) {
    return {
      access_token: row.access_token,
      refresh_token: row.refresh_token,
      expires_at: row.expires_at,
      team_id: row.team_id,
      scope: row.scope,
    };
  }

  // Expirou (ou expira em menos de 1 min) — faz refresh.
  const refreshed = await refreshAccessToken(row.refresh_token);
  return persistMiroToken({ userId, token: refreshed });
}
