/** Default discretion (D-07): trim + lowercase + collapse whitespace */
export function normalizeLabel(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, " ");
}
