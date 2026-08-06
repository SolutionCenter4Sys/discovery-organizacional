import { describe, expect, it } from "vitest";
import type { FlowNodeData } from "@/types";
import {
  getOperationalBadgeVisibility,
  resolveOperationalResponsibles,
  resolveOperationalSystems,
} from "./node-operational-badges";

describe("resolveOperationalSystems", () => {
  it("prefers system names over system_ids UUIDs", () => {
    const data: FlowNodeData = {
      label: "Nova ação",
      source: "human",
      system_ids: ["a34db012-252f-4360-a383-225d41f632c3"],
      systems: ["SAP"],
    };
    expect(resolveOperationalSystems(data)).toEqual(["SAP"]);
  });

  it("falls back to system_ids only when names are absent", () => {
    const id = "a34db012-252f-4360-a383-225d41f632c3";
    const data: FlowNodeData = {
      label: "Nova ação",
      source: "human",
      system_ids: [id],
    };
    expect(resolveOperationalSystems(data)).toEqual([id]);
  });

  it("prefers explicit systemLabels", () => {
    const data: FlowNodeData = {
      label: "Nova ação",
      source: "human",
      system_ids: ["uuid-1"],
      systems: ["SAP"],
    };
    expect(resolveOperationalSystems(data, ["Power BI"])).toEqual(["Power BI"]);
  });
});

describe("resolveOperationalResponsibles", () => {
  it("prefers responsavel text over responsible_ids", () => {
    const data: FlowNodeData = {
      label: "Nova ação",
      source: "human",
      responsible_ids: ["uuid-1"],
      responsavel: "Ana Silva",
    };
    expect(resolveOperationalResponsibles(data)).toEqual(["Ana Silva"]);
  });
});

describe("getOperationalBadgeVisibility", () => {
  it("shows duration and sla when simpleView is false", () => {
    expect(getOperationalBadgeVisibility({ simpleView: false })).toEqual({
      duration: true,
      sla: true,
      responsible: true,
      systems: true,
    });
  });

  it("hides duration and sla when simpleView is true; keeps responsible and systems", () => {
    expect(getOperationalBadgeVisibility({ simpleView: true })).toEqual({
      duration: false,
      sla: false,
      responsible: true,
      systems: true,
    });
  });

  it("defaults to full visibility when simpleView is omitted", () => {
    expect(getOperationalBadgeVisibility({})).toEqual({
      duration: true,
      sla: true,
      responsible: true,
      systems: true,
    });
  });
});
