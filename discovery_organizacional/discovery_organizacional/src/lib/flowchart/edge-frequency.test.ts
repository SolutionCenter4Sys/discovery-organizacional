import { describe, expect, it } from "vitest";
import type { FlowEdgeData, FlowNodeData } from "@/types/flowchart";
import { shouldAnimateTransfer } from "./edge-frequency";

const freq = { count: 10, period: "day" as const };

const edgeWithFreq: Partial<FlowEdgeData> = {
  transfer_frequency: freq,
};

const baseNode: FlowNodeData = {
  label: "Ação",
  source: "human",
};

describe("shouldAnimateTransfer", () => {
  it("returns true with frequency, globalEnabled, and simpleView false", () => {
    expect(
      shouldAnimateTransfer({
        globalEnabled: true,
        edgeData: edgeWithFreq,
        sourceNodeData: baseNode,
        simpleView: false,
      })
    ).toBe(true);
  });

  it("returns false when simpleView is true even if globalEnabled", () => {
    expect(
      shouldAnimateTransfer({
        globalEnabled: true,
        edgeData: edgeWithFreq,
        sourceNodeData: baseNode,
        simpleView: true,
      })
    ).toBe(false);
  });

  it("matches current behavior when simpleView is omitted", () => {
    expect(
      shouldAnimateTransfer({
        globalEnabled: true,
        edgeData: edgeWithFreq,
        sourceNodeData: baseNode,
      })
    ).toBe(true);

    expect(
      shouldAnimateTransfer({
        globalEnabled: false,
        edgeData: edgeWithFreq,
        sourceNodeData: baseNode,
      })
    ).toBe(false);
  });

  it("returns false when show_transfer_animation is false regardless of simpleView", () => {
    const edge: Partial<FlowEdgeData> = {
      transfer_frequency: freq,
      show_transfer_animation: false,
    };
    expect(
      shouldAnimateTransfer({
        globalEnabled: true,
        edgeData: edge,
        simpleView: false,
      })
    ).toBe(false);
    expect(
      shouldAnimateTransfer({
        globalEnabled: true,
        edgeData: edge,
        simpleView: true,
      })
    ).toBe(false);
  });

  it("returns false when sourceNodeData.show_transfer_animations is false", () => {
    const node: FlowNodeData = {
      ...baseNode,
      show_transfer_animations: false,
    };
    expect(
      shouldAnimateTransfer({
        globalEnabled: true,
        edgeData: edgeWithFreq,
        sourceNodeData: node,
        simpleView: false,
      })
    ).toBe(false);
  });

  it("returns false without transfer_frequency", () => {
    expect(
      shouldAnimateTransfer({
        globalEnabled: true,
        edgeData: {},
        simpleView: false,
      })
    ).toBe(false);
  });
});
