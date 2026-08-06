import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FIT_VIEW_ON_LOAD_PADDING,
  scheduleFitViewOnLoad,
} from "./fit-view-on-load";

describe("scheduleFitViewOnLoad", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "requestAnimationFrame",
      (cb: FrameRequestCallback) => {
        cb(0);
        return 0;
      }
    );
  });

  it("chama fitView com padding 0.18 após requestAnimationFrame", () => {
    const fitView = vi.fn();
    scheduleFitViewOnLoad(fitView);

    expect(fitView).toHaveBeenCalledWith({
      padding: FIT_VIEW_ON_LOAD_PADDING,
      duration: 200,
    });
    expect(FIT_VIEW_ON_LOAD_PADDING).toBe(0.18);
  });
});
