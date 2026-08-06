/** Padding padrão para fitView pós-import visual (D-06). */
export const FIT_VIEW_ON_LOAD_PADDING = 0.18;

/** Agenda fitView programático após o canvas montar. */
export function scheduleFitViewOnLoad(
  fitView: (opts: { padding: number; duration: number }) => void
): void {
  requestAnimationFrame(() => {
    fitView({ padding: FIT_VIEW_ON_LOAD_PADDING, duration: 200 });
  });
}
