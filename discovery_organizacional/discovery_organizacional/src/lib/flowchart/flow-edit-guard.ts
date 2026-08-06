/**
 * Guard de edição inline de label — só permite quando exatamente 1 nó não-lane
 * está selecionado e este nó faz parte da seleção (EDIT-02).
 */
export function canEditNodeLabel(
  selectedNodeCount: number,
  isThisNodeSelected: boolean
): boolean {
  return isThisNodeSelected && selectedNodeCount === 1;
}
