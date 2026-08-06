import { extractBpmNodes, lintBpmConventions } from "@/lib/mermaid-bpm";
import type { ProcessModel, ProcessModelElement } from "./types";

export interface FlowQualityMetrics {
  totalNodes: number;
  activityCount: number;
  gatewayCount: number;
  eventCount: number;
  gatewayRatio: number;
  lintErrors: number;
  lintWarnings: number;
  activitiesAsGateways: number;
  gatewaysWithoutQuestion: number;
}

export function metricsFromMermaid(mermaid: string): FlowQualityMetrics {
  const nodes = extractBpmNodes(mermaid);
  const lint = lintBpmConventions(mermaid);

  const activityCount = nodes.filter((n) => n.type === "activity").length;
  const gatewayCount = nodes.filter((n) => n.type === "decision").length;
  const eventCount = nodes.filter((n) => n.type === "event").length;
  const totalNodes = nodes.length;

  const activitiesAsGateways = nodes.filter(
    (n) =>
      n.type === "decision" &&
      /^(preparar|agendar|realizar|enviar|analisar|validar|notificar|aguardar)\b/i.test(
        n.label
      )
  ).length;

  const gatewaysWithoutQuestion = nodes.filter(
    (n) => n.type === "decision" && !n.label.trim().endsWith("?")
  ).length;

  return {
    totalNodes,
    activityCount,
    gatewayCount,
    eventCount,
    gatewayRatio: totalNodes > 0 ? gatewayCount / totalNodes : 0,
    lintErrors: lint.errors.length,
    lintWarnings: lint.warnings.length,
    activitiesAsGateways,
    gatewaysWithoutQuestion,
  };
}

export function metricsFromProcessModel(model: ProcessModel): FlowQualityMetrics {
  const elements = model.elements;
  const activityCount = elements.filter((e) => e.kind === "activity").length;
  const gatewayCount = elements.filter(
    (e) => e.kind === "gateway_exclusive"
  ).length;
  const eventCount = elements.filter(
    (e) =>
      e.kind === "start_event" || e.kind === "end_event" || e.kind === "wait_event"
  ).length;
  const totalNodes = elements.length;

  const activitiesAsGateways = elements.filter(
    (e) =>
      e.kind === "gateway_exclusive" &&
      /^(preparar|agendar|realizar|enviar|analisar|validar|notificar|aguardar)\b/i.test(
        e.label
      )
  ).length;

  const gatewaysWithoutQuestion = elements.filter(
    (e) => e.kind === "gateway_exclusive" && !e.label.trim().endsWith("?")
  ).length;

  return {
    totalNodes,
    activityCount,
    gatewayCount,
    eventCount,
    gatewayRatio: totalNodes > 0 ? gatewayCount / totalNodes : 0,
    lintErrors: 0,
    lintWarnings: 0,
    activitiesAsGateways,
    gatewaysWithoutQuestion,
  };
}

export interface GoldenSpec {
  maxGatewayRatio: number;
  expectedElementKinds: Record<
    string,
    { min: number; max: number }
  >;
  requiredActivityLabels?: string[];
  requiredGatewayPatterns?: string[];
  forbiddenPatterns?: Array<{
    kind: string;
    labelContains: string;
  }>;
}

export interface GoldenEvalResult {
  pass: boolean;
  failures: string[];
  metrics: FlowQualityMetrics;
}

function countByKind(
  elements: ProcessModelElement[] | ReturnType<typeof extractBpmNodes>
): Record<string, number> {
  if (elements.length === 0) return {};
  const first = elements[0];
  if ("kind" in first) {
    const counts: Record<string, number> = {};
    for (const el of elements as ProcessModelElement[]) {
      counts[el.kind] = (counts[el.kind] ?? 0) + 1;
    }
    return counts;
  }
  const counts: Record<string, number> = {};
  for (const n of elements as ReturnType<typeof extractBpmNodes>) {
    let kind: string;
    if (n.type === "decision") {
      kind = "gateway_exclusive";
    } else if (n.type === "activity") {
      kind = "activity";
    } else if (n.type === "system") {
      kind = "system_task";
    } else if (n.type === "event") {
      const lower = n.label.toLowerCase();
      kind =
        lower.includes("fim") ||
        lower.includes("encerr") ||
        lower.includes("rejeit") ||
        lower.includes("confirm")
          ? "end_event"
          : "start_event";
    } else {
      kind = n.type;
    }
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
  return counts;
}

export function evaluateAgainstGolden(
  mermaid: string,
  golden: GoldenSpec
): GoldenEvalResult {
  const metrics = metricsFromMermaid(mermaid);
  const failures: string[] = [];
  const nodes = extractBpmNodes(mermaid);
  const kindCounts = countByKind(nodes);

  if (metrics.gatewayRatio > golden.maxGatewayRatio) {
    failures.push(
      `Gateway ratio ${(metrics.gatewayRatio * 100).toFixed(0)}% > ${(golden.maxGatewayRatio * 100).toFixed(0)}%`
    );
  }

  if (metrics.activitiesAsGateways > 0) {
    failures.push(
      `${metrics.activitiesAsGateways} atividade(s) classificada(s) como gateway`
    );
  }

  if (metrics.lintErrors > 0) {
    failures.push(`${metrics.lintErrors} erro(s) de lint BPM`);
  }

  for (const [kind, bounds] of Object.entries(golden.expectedElementKinds)) {
    let count: number;
    switch (kind) {
      case "activity":
        count = metrics.activityCount;
        break;
      case "gateway_exclusive":
        count = metrics.gatewayCount;
        break;
      case "start_event":
      case "end_event":
      case "system_task":
        count = kindCounts[kind] ?? 0;
        break;
      default:
        count = kindCounts[kind] ?? 0;
    }
    if (count < bounds.min) {
      failures.push(`${kind}: ${count} < min ${bounds.min}`);
    }
    if (count > bounds.max) {
      failures.push(`${kind}: ${count} > max ${bounds.max}`);
    }
  }

  const activityLabels = nodes
    .filter((n) => n.type === "activity")
    .map((n) => n.label.toLowerCase());

  for (const required of golden.requiredActivityLabels ?? []) {
    const found = activityLabels.some((l) =>
      l.includes(required.toLowerCase())
    );
    if (!found) {
      failures.push(`Atividade ausente: "${required}"`);
    }
  }

  const gatewayLabels = nodes
    .filter((n) => n.type === "decision")
    .map((n) => n.label.toLowerCase());

  for (const pattern of golden.requiredGatewayPatterns ?? []) {
    const found = gatewayLabels.some((l) => l.includes(pattern.toLowerCase()));
    if (!found) {
      failures.push(`Gateway ausente contendo: "${pattern}"`);
    }
  }

  for (const forbidden of golden.forbiddenPatterns ?? []) {
    for (const n of nodes) {
      if (
        forbidden.kind === "gateway_exclusive" &&
        n.type === "decision" &&
        n.label.toLowerCase().includes(forbidden.labelContains.toLowerCase())
      ) {
        failures.push(
          `Gateway proibido contendo "${forbidden.labelContains}": ${n.label}`
        );
      }
    }
  }

  return { pass: failures.length === 0, failures, metrics };
}
