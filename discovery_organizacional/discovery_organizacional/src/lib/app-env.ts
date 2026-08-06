export type AppEnv = "HML" | "PRD";

/** Ambiente de deploy configurável via APP_ENV (.env). Padrão: HML. */
export function getAppEnv(): AppEnv {
  const raw = process.env.APP_ENV?.trim().toUpperCase();
  return raw === "PRD" ? "PRD" : "HML";
}

export function isProdDeploy(): boolean {
  return getAppEnv() === "PRD";
}
