/**
 * Feature flag do módulo Tokens (comercial).
 * Env: TOKENS_MODULE_ENABLED / NEXT_PUBLIC_TOKENS_MODULE_ENABLED = "true"|"1"
 */
function envTruthy(value: string | undefined): boolean {
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}

export function isTokensModuleEnabled(): boolean {
  return (
    envTruthy(process.env.TOKENS_MODULE_ENABLED) ||
    envTruthy(process.env.NEXT_PUBLIC_TOKENS_MODULE_ENABLED)
  );
}

export class TokensModuleDisabledError extends Error {
  status = 404 as const;
  constructor(message = "Módulo Tokens não habilitado") {
    super(message);
    this.name = "TokensModuleDisabledError";
  }
}

/** Lança 404 semântico se o módulo estiver OFF — usar no início de rotas /api/tokens/*. */
export function assertTokensModuleEnabled(): void {
  if (!isTokensModuleEnabled()) {
    throw new TokensModuleDisabledError();
  }
}
