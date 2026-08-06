let cachedOrgId: string | null = null;

/**
 * Retorna o UUID da organização do deploy (single-tenant).
 * Falha explícito se ORG_ID não estiver configurada (D-02).
 */
export function getOrganizationId(): string {
  if (cachedOrgId) return cachedOrgId;
  const orgId = process.env.ORG_ID?.trim();
  if (!orgId) {
    throw new Error("ORG_ID não configurada");
  }
  cachedOrgId = orgId;
  return orgId;
}

/** Apenas para testes — limpa cache entre casos. */
export function resetOrganizationIdCacheForTests(): void {
  cachedOrgId = null;
}
