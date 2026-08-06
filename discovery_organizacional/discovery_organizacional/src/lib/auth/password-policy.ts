const PASSWORD_RE = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

/** D-06: retorna mensagem de erro em português ou null se válida. */
export function validatePassword(password: string): string | null {
  if (!PASSWORD_RE.test(password)) {
    return "Senha deve ter 8+ caracteres, maiúscula, número e símbolo.";
  }
  return null;
}

/**
 * D-02: valida domínio do e-mail contra ALLOWED_EMAIL_DOMAINS.
 * Lista vazia permite todos (fallback dev — definir env em produção).
 */
export function isEmailDomainAllowed(email: string): boolean {
  const domains = (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  if (domains.length === 0) return true;
  const domain = email.split("@")[1]?.toLowerCase();
  return domain ? domains.includes(domain) : false;
}
