import { CATALOG_ICON_KEYS } from "./catalog-icon-keys";

const ICON_KEY_SET = new Set<string>(CATALOG_ICON_KEYS);

export function normalizeCatalogName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export function isValidIconKey(key: string): boolean {
  return ICON_KEY_SET.has(key);
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_RE.test(value);
}
