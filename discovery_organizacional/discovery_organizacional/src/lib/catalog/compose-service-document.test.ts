import { describe, expect, it } from "vitest";
import { composeServiceDocument } from "./compose-service-document";

describe("composeServiceDocument", () => {
  it("produz texto estável e hash determinístico", () => {
    const a = composeServiceDocument({
      nome: "Fechamento fiscal",
      tipo_servico: "Demanda",
      area_name: "Contábil",
      descricao: "Fecha o mês",
      complexidade: "M",
      complexidade_label: "Média",
      frases_gatilho: ["fechamento", "fiscal"],
      system_names: ["SAP"],
      process_names: ["AS-IS Fechamento"],
    });
    const b = composeServiceDocument({
      nome: "Fechamento fiscal",
      tipo_servico: "Demanda",
      area_name: "Contábil",
      descricao: "Fecha o mês",
      complexidade: "M",
      complexidade_label: "Média",
      frases_gatilho: ["fechamento", "fiscal"],
      system_names: ["SAP"],
      process_names: ["AS-IS Fechamento"],
    });
    expect(a.text).toContain("Serviço: Fechamento fiscal");
    expect(a.text).toContain("Palavras-chave: fechamento | fiscal");
    expect(a.hash).toBe(b.hash);
    expect(a.hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("muda hash quando campo de compose muda", () => {
    const a = composeServiceDocument({
      nome: "A",
      tipo_servico: "T",
      descricao: "um",
    });
    const b = composeServiceDocument({
      nome: "A",
      tipo_servico: "T",
      descricao: "dois",
    });
    expect(a.hash).not.toBe(b.hash);
  });

  it("inclui SLA tipado formatado quando valor+unidade presentes", () => {
    const doc = composeServiceDocument({
      nome: "A",
      tipo_servico: "T",
      sla_valor: 2,
      sla_unidade: "dias_uteis",
      sla_text: "expediente",
    });
    expect(doc.text).toContain("SLA: 2 dias úteis (expediente)");
  });

  it("inclui nomes de entregáveis no compose", () => {
    const doc = composeServiceDocument({
      nome: "A",
      tipo_servico: "T",
      deliverable_names: ["Relatório", "Dashboard"],
    });
    expect(doc.text).toContain("Entregáveis: Relatório | Dashboard");
  });
});
