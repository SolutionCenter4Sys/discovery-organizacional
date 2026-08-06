import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatTranscriptForPrompt,
  parseMeetingTranscript,
  parseVttTranscript,
} from "./parse-meeting-transcript";
import { isMeetingTranscriptText } from "./detect-meeting-transcript";
import { enforceBpmnProcessModel } from "./bpmn-enforcer";
import { processModelToMermaid } from "./process-model-to-mermaid";
import { metricsFromMermaid } from "./eval-metrics";
import type { ProcessModel } from "./types";

const fixtureVtt = readFileSync(
  join(__dirname, "../../documents/__fixtures__/teams-gravacao-discovery.vtt"),
  "utf8"
);

describe("parse-meeting-transcript", () => {
  it("parseia VTT Teams com speakers", () => {
    const parsed = parseVttTranscript(fixtureVtt);
    expect(parsed.turns.length).toBeGreaterThanOrEqual(1);
    expect(parsed.speakers.some((s) => s.includes("Monica"))).toBe(true);
    expect(parsed.turns[0]?.text).not.toContain("<v");
    expect(parsed.turns[0]?.text).toContain("NPS");
  });

  it("detecta meeting transcript", () => {
    expect(isMeetingTranscriptText(fixtureVtt, "discovery.vtt")).toBe(true);
    expect(isMeetingTranscriptText("Processo simples sem speakers")).toBe(false);
  });

  it("formata para prompt com speaker", () => {
    const parsed = parseMeetingTranscript(fixtureVtt, "discovery.vtt");
    const formatted = formatTranscriptForPrompt(parsed);
    expect(formatted).toContain("Monica");
    expect(formatted).toContain("NPS");
  });
});

describe("bpmn-enforcer", () => {
  it("reclassifica {Preparar NPS} como activity", () => {
    const bad: ProcessModel = {
      meta: { processExperts: [], speakers: [] },
      elements: [
        { id: "g1", kind: "gateway_exclusive", label: "Preparar NPS" },
        { id: "g2", kind: "gateway_exclusive", label: "Final do mês?" },
      ],
      edges: [],
    };
    const fixed = enforceBpmnProcessModel(bad);
    expect(fixed.elements[0].kind).toBe("activity");
    expect(fixed.elements[0].label).toMatch(/Preparar/i);
    expect(fixed.elements[1].label).toMatch(/\?$/);
  });
});

describe("process-model-to-mermaid", () => {
  it("emite retângulos para activities e losangos para gateways", () => {
    const model: ProcessModel = {
      meta: { processExperts: ["Monica"], speakers: ["Monica"] },
      elements: [
        { id: "start", kind: "start_event", label: "Final do mês atingido" },
        { id: "g1", kind: "gateway_exclusive", label: "É final do mês?" },
        { id: "a1", kind: "activity", label: "Preparar NPS" },
        { id: "end", kind: "end_event", label: "Fluxo encerrado" },
      ],
      edges: [
        { from: "start", to: "g1" },
        { from: "g1", to: "a1", label: "Sim" },
        { from: "a1", to: "end" },
      ],
    };
    const mermaid = processModelToMermaid(model);
    expect(mermaid).toContain("[Preparar NPS]");
    expect(mermaid).toContain("{É final do mês?}");
    const metrics = metricsFromMermaid(mermaid);
    expect(metrics.activityCount).toBe(1);
    expect(metrics.gatewayCount).toBe(1);
  });
});
