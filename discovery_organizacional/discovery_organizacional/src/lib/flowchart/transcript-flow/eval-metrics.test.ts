import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import golden from "./__fixtures__/nps-vtt-golden.json";
import {
  evaluateAgainstGolden,
  metricsFromMermaid,
} from "./eval-metrics";

/** Mermaid simulando o bug reportado: tudo como decisão. */
const BAD_ALL_DECISIONS = `
flowchart LR
  start((Início))
  g1{Final do mês ou projeto}
  g2{Final do mês?}
  g3{Final do projeto?}
  g4{Preparar NPS}
  g5{Aguardar final do mês}
  start --> g1 --> g2
  g2 -->|Não| g3
  g3 -->|Sim| g4
  g3 -->|Não| g5
  g5 -.-> g1
`.trim();

/** Mermaid BPMN-correto simplificado para o fluxo NPS. */
const GOOD_NPS_MERMAID = `
flowchart LR
  start((Final do mês atingido))
  g1{É final do mês?}
  g2{É final do projeto?}
  execNps[Executar fluxo NPS delivery]
  prep[Preparar NPS]
  agenda[Agendar reunião]
  reuniao[Realizar reunião com cliente]
  email[Enviar e-mail de formalização]
  analise[Analisar resposta NPS]
  pbi[/Power BI/]
  notificar[Notificar líderes]
  g3{Plano de ação necessário?}
  validar[Validar plano de ação]
  aguardar((Aguardando final do mês))
  fim((Fluxo encerrado))
  start --> g1
  g1 -->|Sim| execNps --> fim
  g1 -->|Não| g2
  g2 -->|Sim| prep --> agenda --> reuniao --> email --> analise --> pbi --> notificar --> g3
  g2 -->|Não| aguardar
  aguardar -.-> start
  g3 -->|Não| fim
  g3 -->|Sim| validar --> fim
`.trim();

describe("eval-metrics — golden NPS VTT", () => {
  it("detecta fluxo ruim (todas decisões) como FAIL", () => {
    const result = evaluateAgainstGolden(BAD_ALL_DECISIONS, golden);
    expect(result.pass).toBe(false);
    expect(result.failures.length).toBeGreaterThan(0);
    expect(result.metrics.gatewayRatio).toBeGreaterThan(0.5);
    expect(result.metrics.activitiesAsGateways).toBeGreaterThan(0);
  });

  it("aceita fluxo BPMN-correto simplificado como PASS", () => {
    const result = evaluateAgainstGolden(GOOD_NPS_MERMAID, golden);
    expect(result.metrics.activityCount).toBeGreaterThanOrEqual(8);
    expect(result.metrics.gatewayRatio).toBeLessThanOrEqual(golden.maxGatewayRatio);
    expect(result.metrics.activitiesAsGateways).toBe(0);
    expect(result.pass).toBe(true);
  });

  it("métricas básicas a partir de Mermaid", () => {
    const m = metricsFromMermaid(GOOD_NPS_MERMAID);
    expect(m.totalNodes).toBeGreaterThan(10);
    expect(m.activityCount).toBeGreaterThan(m.gatewayCount);
  });
});

describe("fixture VTT existe para benchmark", () => {
  it("teams-gravacao-discovery.vtt disponível", () => {
    const vttPath = join(
      __dirname,
      "../../documents/__fixtures__/teams-gravacao-discovery.vtt"
    );
    const content = readFileSync(vttPath, "utf8");
    expect(content).toContain("WEBVTT");
    expect(content).toContain("NPS");
  });
});
