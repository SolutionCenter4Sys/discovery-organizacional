/**
 * Máquina de estados para visibilidade de handles (CONN-04).
 * Lib pura — timers ficam no hook `useNodeHandleVisibility`.
 */

export const HIDE_DELAY_MS = 175;

export type HandleVisibilityEvent =
  | "pointerEnter"
  | "pointerLeave"
  | "handlePointerEnter"
  | "connectionDragStart"
  | "connectionDragEnd"
  | "hideTimeoutFired";

export interface HandleVisibilityState {
  visible: boolean;
  pinned: boolean;
  hideScheduled: boolean;
}

export function createHandleVisibilityState(): HandleVisibilityState {
  return { visible: false, pinned: false, hideScheduled: false };
}

export function reduceHandleVisibility(
  state: HandleVisibilityState,
  event: HandleVisibilityEvent
): HandleVisibilityState {
  switch (event) {
    case "pointerEnter":
    case "handlePointerEnter":
      return {
        visible: true,
        pinned: state.pinned,
        hideScheduled: false,
      };
    case "pointerLeave":
      return {
        ...state,
        hideScheduled: true,
      };
    case "connectionDragStart":
      return {
        visible: true,
        pinned: true,
        hideScheduled: false,
      };
    case "connectionDragEnd":
      return {
        visible: state.visible,
        pinned: false,
        hideScheduled: state.hideScheduled,
      };
    case "hideTimeoutFired":
      if (state.pinned) {
        return state;
      }
      return {
        visible: false,
        pinned: false,
        hideScheduled: false,
      };
    default: {
      const _exhaustive: never = event;
      return _exhaustive;
    }
  }
}
