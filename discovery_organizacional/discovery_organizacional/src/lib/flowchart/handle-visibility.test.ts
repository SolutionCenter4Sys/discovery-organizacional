import { describe, expect, it, vi } from "vitest";
import {
  createHandleVisibilityState,
  HIDE_DELAY_MS,
  reduceHandleVisibility,
} from "./handle-visibility";

describe("handle-visibility", () => {
  it("Test 1: estado inicial visible false", () => {
    const state = createHandleVisibilityState();
    expect(state.visible).toBe(false);
    expect(state.pinned).toBe(false);
    expect(state.hideScheduled).toBe(false);
  });

  it("Test 2: pointerEnter → visible true imediato", () => {
    const next = reduceHandleVisibility(createHandleVisibilityState(), "pointerEnter");
    expect(next.visible).toBe(true);
    expect(next.hideScheduled).toBe(false);
  });

  it("Test 3: pointerLeave → após 175ms sem eventos → visible false", () => {
    vi.useFakeTimers();
    let state = createHandleVisibilityState();
    state = reduceHandleVisibility(state, "pointerEnter");
    state = reduceHandleVisibility(state, "pointerLeave");
    expect(state.hideScheduled).toBe(true);
    expect(state.visible).toBe(true);

    vi.advanceTimersByTime(HIDE_DELAY_MS);
    state = reduceHandleVisibility(state, "hideTimeoutFired");
    expect(state.visible).toBe(false);
    expect(state.hideScheduled).toBe(false);
    vi.useRealTimers();
  });

  it("Test 4: pointerLeave seguido de pointerEnter antes de 175ms → permanece visible true", () => {
    vi.useFakeTimers();
    let state = createHandleVisibilityState();
    state = reduceHandleVisibility(state, "pointerEnter");
    state = reduceHandleVisibility(state, "pointerLeave");
    vi.advanceTimersByTime(HIDE_DELAY_MS - 1);
    state = reduceHandleVisibility(state, "pointerEnter");
    expect(state.visible).toBe(true);
    expect(state.hideScheduled).toBe(false);
    vi.useRealTimers();
  });

  it("Test 5: connectionDragStart força visible e pinned; connectionDragEnd libera pin", () => {
    let state = createHandleVisibilityState();
    state = reduceHandleVisibility(state, "connectionDragStart");
    expect(state.visible).toBe(true);
    expect(state.pinned).toBe(true);

    state = reduceHandleVisibility(state, "connectionDragEnd");
    expect(state.pinned).toBe(false);
    expect(state.visible).toBe(true);
  });

  it("Test 6: handlePointerEnter após pointerLeave cancela hide pendente → visible true", () => {
    let state = createHandleVisibilityState();
    state = reduceHandleVisibility(state, "pointerEnter");
    state = reduceHandleVisibility(state, "pointerLeave");
    expect(state.hideScheduled).toBe(true);

    state = reduceHandleVisibility(state, "handlePointerEnter");
    expect(state.visible).toBe(true);
    expect(state.hideScheduled).toBe(false);
  });

  it("hideTimeoutFired não oculta quando pinned", () => {
    let state = createHandleVisibilityState();
    state = reduceHandleVisibility(state, "connectionDragStart");
    state = reduceHandleVisibility(state, "pointerLeave");
    state = reduceHandleVisibility(state, "hideTimeoutFired");
    expect(state.visible).toBe(true);
    expect(state.pinned).toBe(true);
  });
});
