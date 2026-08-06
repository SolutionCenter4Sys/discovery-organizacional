/**
 * Feature flag da integração Miro (OAuth + import de frames).
 * BETA temporariamente desabilitada — reative alterando para `false`.
 */
export const MIRO_FEATURE_TEMPORARILY_DISABLED = true;

export const MIRO_FEATURE_DISABLED_MESSAGE =
  "Integração Miro (BETA) temporariamente desabilitada. Use importação de PDF, PNG ou SVG enquanto isso.";

export function isMiroFeatureEnabled(): boolean {
  return !MIRO_FEATURE_TEMPORARILY_DISABLED;
}
