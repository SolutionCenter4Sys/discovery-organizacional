/**
 * Converte URLs estilo SQLAlchemy (ex.: postgresql+asyncpg://) para libpq/node-pg.
 * Mantém paridade com scripts/migration-helpers.mjs.
 */
export function normalizeDatabaseUrl(url: string): string {
  return url.replace(/^(postgres(?:ql)?)\+[^:/]+:/i, "$1:");
}
