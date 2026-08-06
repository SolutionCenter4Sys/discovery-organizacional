import { describe, expect, it } from "vitest";
import { mermaidToReactFlow } from "./mermaid-to-reactflow";

const MERMAID = `flowchart LR
  start_final_do_mes((Final do mês atingido))
  gw_final_do_mes{É final do mês?}
  gw_final_do_projeto{É final do projeto?}
  aguardar_final_do_mes((Aguardar final do mês))
  preparar_nps[Preparar NPS]
  agendar_reuniao[Fazer agenda de reunião com o cliente]
  realizar_reuniao[Realizar reunião com o cliente]
  enviar_email_formalizacao[Enviar e-mail de formalização ao cliente]
  responder_nps[Responder NPS]
  analisar_nps[Analisar NPS e comparar com lições aprendidas]
  consultar_power_bi[/Power BI/]
  consultar_azure[/Azure/]
  definir_score[Definir score do NPS]
  avisar_lideres[Avisar líderes, gerentes de projeto e governança]
  gw_plano_de_acao{É gerado plano de ação?}
  validar_plano_de_acao[Validar plano de ação com gerente de projeto]
  elaborar_plano_acao_detratores_neutros[Elaborar plano de ação obrigatório para detratores e neutros]
  end_fluxo_encerrado((Fluxo encerrado))
  start_final_do_mes --> gw_final_do_mes
  gw_final_do_mes -->|Sim| preparar_nps
  gw_final_do_mes -->|Não| gw_final_do_projeto
  gw_final_do_projeto -->|Sim| preparar_nps
  gw_final_do_projeto -->|Não| aguardar_final_do_mes
  aguardar_final_do_mes --> gw_final_do_mes
  preparar_nps --> agendar_reuniao
  agendar_reuniao --> realizar_reuniao
  realizar_reuniao --> enviar_email_formalizacao
  enviar_email_formalizacao --> responder_nps
  responder_nps --> analisar_nps
  analisar_nps --> consultar_power_bi
  consultar_power_bi --> consultar_azure
  consultar_azure --> definir_score
  definir_score --> avisar_lideres
  avisar_lideres --> gw_plano_de_acao
  gw_plano_de_acao -->|Não| end_fluxo_encerrado
  gw_plano_de_acao -->|Sim| validar_plano_de_acao
  validar_plano_de_acao --> elaborar_plano_acao_detratores_neutros
  elaborar_plano_acao_detratores_neutros --> end_fluxo_encerrado

classDef start fill:#166534,stroke:#22c55e,color:#fff
classDef end fill:#7f1d1d,stroke:#f87171,color:#fff
classDef action fill:#1e3a5f,stroke:#3b82f6,color:#fff
classDef decision fill:#713f12,stroke:#f59e0b,color:#fff
classDef system fill:#312e81,stroke:#818cf8,color:#fff
classDef subprocess fill:#134e4a,stroke:#2dd4bf,color:#fff
class start_final_do_mes,aguardar_final_do_mes start
class gw_final_do_mes,gw_final_do_projeto,gw_plano_de_acao decision
class preparar_nps,agendar_reuniao,realizar_reuniao,enviar_email_formalizacao,responder_nps,analisar_nps,definir_score,avisar_lideres,validar_plano_de_acao,elaborar_plano_acao_detratores_neutros action
class consultar_power_bi,consultar_azure system
class end_fluxo_encerrado end`;

describe("mermaid class assignments — processo NPS real", () => {
  it("preserva tipos declarados em class ... start|action|decision|end", () => {
    const { json } = mermaidToReactFlow(MERMAID);
    const byId = Object.fromEntries(json.nodes.map((n) => [n.id, n.type]));

    expect(byId.start_final_do_mes).toBe("start");
    expect(byId.aguardar_final_do_mes).toBe("start");
    expect(byId.gw_final_do_mes).toBe("decision");
    expect(byId.gw_final_do_projeto).toBe("decision");
    expect(byId.agendar_reuniao).toBe("action");
    expect(byId.realizar_reuniao).toBe("action");
    expect(byId.end_fluxo_encerrado).toBe("end");
  });
});
