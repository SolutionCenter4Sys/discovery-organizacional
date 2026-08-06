const LEGACY_SIDE_HANDLES = new Set(["top", "right", "bottom", "left"]);

/** Normaliza IDs legados (`right`) para o par source/target (`right-s` / `right-t`). */
export function normalizeConnectionHandle(
  handleId: string | null | undefined,
  role: "source" | "target"
): string | null | undefined {
  if (handleId == null || handleId === "") return handleId;
  if (LEGACY_SIDE_HANDLES.has(handleId)) {
    return role === "source" ? `${handleId}-s` : `${handleId}-t`;
  }
  return handleId;
}
