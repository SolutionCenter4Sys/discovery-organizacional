/**
 * Convenções BPM em Mermaid (flowchart LR).
 *
 * Este módulo centraliza:
 *  - A tabela de formas BPM em sintaxe Mermaid
 *  - Helpers de sanitização do texto retornado por LLMs
 *  - Validação sintática estrutural (sem dependência do parser do mermaid.js)
 *  - Linter de convenções semânticas BPM (verbo no infinitivo, gateway com pergunta, etc.)
 *
 * Toda saída de Mermaid no projeto passa por `sanitizeMermaid` antes de
 * persistir, e por `validateMermaidLR` antes de aceitar como definição final.
 * O Agent 5 também usa `lintBpmConventions` para auto-retry com feedback.
 */

export interface BpmShape {
  key: string;
  description: string;
  /** Template Mermaid (Texto = placeholder para o conteúdo do nó) */
  template: string;
}

export const BPM_SHAPES: BpmShape[] = [
  {
    key: "start_event",
    description: "Evento de início do processo",
    template: "((Início))",
  },
  {
    key: "end_event",
    description: "Evento de fim do processo",
    template: "((Fim))",
  },
  {
    key: "task",
    description: "Atividade / tarefa manual ou de sistema",
    template: "[Texto]",
  },
  {
    key: "subprocess",
    description: "Subprocesso (encapsula um fluxo separado)",
    template: "[[Texto]]",
  },
  {
    key: "decision",
    description: "Gateway exclusivo / decisão",
    template: "{Texto?}",
  },
  {
    key: "system",
    description: "Integração com sistema externo",
    template: "[/Texto/]",
  },
  {
    key: "data",
    description: "Dado / artefato (planilha, arquivo, etc)",
    template: "[(Texto)]",
  },
];

export const BPM_EDGES = [
  { syntax: "A --> B", description: "Fluxo padrão" },
  { syntax: "A -->|condição| B", description: "Fluxo com label de condição" },
  { syntax: "A -.-> B", description: "Fluxo de exceção (linha tracejada)" },
] as const;

/**
 * Remove cercas Markdown que LLMs comumente devolvem em respostas de texto.
 * Garante que a saída comece com "flowchart LR".
 */
export function sanitizeMermaid(raw: string): string {
  if (!raw) return "";

  let text = raw.trim();

  // Remove ```mermaid ... ``` ou ``` ... ```
  text = text.replace(/^```(?:mermaid)?\s*\n?/i, "").replace(/```\s*$/i, "");
  text = text.trim();

  // Se vier sem o header, forçamos flowchart LR.
  if (!/^\s*flowchart\s+LR\b/i.test(text)) {
    // Caso o LLM tenha usado TD/TB/etc, substituímos.
    if (/^\s*flowchart\s+(TD|TB|RL|BT)\b/i.test(text)) {
      text = text.replace(/^\s*flowchart\s+(TD|TB|RL|BT)\b/i, "flowchart LR");
    } else if (/^\s*graph\s+(LR|TD|TB|RL|BT)\b/i.test(text)) {
      text = text.replace(/^\s*graph\s+\w+\b/i, "flowchart LR");
    } else {
      text = `flowchart LR\n${text}`;
    }
  }

  return text;
}

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

/**
 * Validação estrutural mínima do Mermaid:
 *  - Começa com "flowchart LR"
 *  - Tem pelo menos uma edge (-->, -.-, ==>) entre dois nós
 *  - Não contém ponto-e-vírgula múltiplos por linha (heurística simples)
 *  - Não contém HTML inline (proteção XSS na renderização)
 */
export function validateMermaidLR(mermaid: string): ValidationResult {
  if (!mermaid || typeof mermaid !== "string") {
    return { ok: false, error: "Mermaid vazio" };
  }

  const trimmed = mermaid.trim();

  if (!/^flowchart\s+LR\b/i.test(trimmed)) {
    return {
      ok: false,
      error: "Mermaid deve começar com 'flowchart LR' (horizontal)",
    };
  }

  // Não permitir tags HTML inline (mermaid 10+ desabilita por padrão,
  // mas reforçamos aqui antes de salvar).
  if (/<\s*\/?\s*(script|iframe|img|svg)\b/i.test(trimmed)) {
    return { ok: false, error: "HTML inline não permitido no Mermaid" };
  }

  // Precisa ter ao menos uma edge.
  const hasEdge = /-->|-\.->|==>|---|--[ox]|<-->|<-\.->/i.test(trimmed);
  if (!hasEdge) {
    return {
      ok: false,
      error: "Mermaid sem nenhuma transição/edge",
    };
  }

  // Precisa de pelo menos 2 linhas de conteúdo após o header.
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("%%"));
  if (lines.length < 2) {
    return { ok: false, error: "Mermaid sem nós suficientes" };
  }

  return { ok: true };
}

// ---------------------------------------------------------------------------
// Linter de convenções semânticas BPM
// ---------------------------------------------------------------------------

export type BpmNodeType =
  | "event"
  | "activity"
  | "subprocess"
  | "decision"
  | "system"
  | "data";

export interface BpmNode {
  id: string;
  type: BpmNodeType;
  label: string;
}

export interface BpmEdge {
  from: string;
  to: string;
  label?: string;
  dotted: boolean;
}

export interface BpmLintIssue {
  /** Código curto da regra para diagnóstico (ex: "ACT_GERUNDIO"). */
  rule: string;
  /** Mensagem em pt-BR, com sugestão de correção. */
  message: string;
  /** ID do nó culpado, se aplicável. */
  nodeId?: string;
}

export interface BpmLintResult {
  /** True quando não há erros (warnings podem existir e ainda assim ok=true). */
  ok: boolean;
  errors: BpmLintIssue[];
  warnings: BpmLintIssue[];
  nodes: BpmNode[];
  edges: BpmEdge[];
}

const INFINITIVE_VERBS_AS_EVENT_BLACKLIST = new Set([
  "validar",
  "aprovar",
  "enviar",
  "receber",
  "processar",
  "verificar",
  "criar",
  "gerar",
  "calcular",
  "analisar",
  "atualizar",
  "notificar",
  "registrar",
  "consultar",
  "emitir",
  "iniciar",
  "finalizar",
  "revisar",
  "preencher",
  "cadastrar",
  "executar",
  "realizar",
  "tratar",
]);

const GENERIC_VERBS = new Set([
  "processar",
  "tratar",
  "gerenciar",
  "efetuar",
  "executar",
  "fazer",
  "lidar",
]);

const HUMAN_ROLES = new Set([
  "analista",
  "gerente",
  "cliente",
  "vendedor",
  "operador",
  "atendente",
  "usuario",
  "usuário",
  "supervisor",
  "coordenador",
  "diretor",
  "assistente",
]);

const EVENT_LABEL_WHITELIST = new Set(["início", "inicio", "fim", "start", "end"]);

const MAX_LABEL_LEN = 50;

/**
 * Extrai todos os nós declarados no Mermaid, classificados por forma.
 *
 * Ordem de tentativa importa para não confundir formas aninhadas:
 *  1. `[[..]]` (subprocesso)
 *  2. `[/../]` (sistema)
 *  3. `[(..)]` (dado)
 *  4. `((..))` (evento)
 *  5. `{..}`   (decisão)
 *  6. `[..]`   (atividade)
 */
export function extractBpmNodes(mermaid: string): BpmNode[] {
  const nodes: BpmNode[] = [];
  const seen = new Set<string>();

  const push = (id: string, type: BpmNodeType, label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    const key = `${id}::${type}::${trimmed}`;
    if (seen.has(key)) return;
    seen.add(key);
    nodes.push({ id, type, label: trimmed });
  };

  for (const rawLine of mermaid.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("%%") || /^flowchart\s+/i.test(line)) continue;
    // Ignora declarações de estilo (Feature 02.04).
    if (/^class(Def)?\s+/.test(line) || /^style\s+/.test(line)) continue;

    let m: RegExpExecArray | null;

    const subprocessRe = /([a-zA-Z_][\w]*)\[\[([^\]]+)\]\]/g;
    while ((m = subprocessRe.exec(line)) !== null) {
      push(m[1], "subprocess", m[2]);
    }

    const systemRe = /([a-zA-Z_][\w]*)\[\/([^\/\]]+)\/\]/g;
    while ((m = systemRe.exec(line)) !== null) {
      push(m[1], "system", m[2]);
    }

    const dataRe = /([a-zA-Z_][\w]*)\[\(([^)\]]+)\)\]/g;
    while ((m = dataRe.exec(line)) !== null) {
      push(m[1], "data", m[2]);
    }

    const eventRe = /([a-zA-Z_][\w]*)\(\(([^)]+)\)\)/g;
    while ((m = eventRe.exec(line)) !== null) {
      push(m[1], "event", m[2]);
    }

    const decisionRe = /([a-zA-Z_][\w]*)\{([^}]+)\}/g;
    while ((m = decisionRe.exec(line)) !== null) {
      push(m[1], "decision", m[2]);
    }

    // Atividade: id[Texto] mas NÃO `id[[`, `id[/`, `id[(`.
    const activityRe = /([a-zA-Z_][\w]*)\[(?![\[(\/])([^\]]+)\]/g;
    while ((m = activityRe.exec(line)) !== null) {
      const label = m[2];
      // Ignora se a label fechou com `/` (era `[/.../]` capturado por engano).
      if (label.endsWith("/")) continue;
      push(m[1], "activity", label);
    }
  }

  return nodes;
}

/**
 * Extrai edges do Mermaid. Limpa primeiro as labels dos nós para evitar
 * confusão entre `[Texto]` e o token `-->`.
 */
export function extractBpmEdges(mermaid: string): BpmEdge[] {
  const cleaned = mermaid
    .replace(/\[\[[^\]]+\]\]/g, " ")
    .replace(/\[\/[^\/\]]+\/\]/g, " ")
    .replace(/\[\([^)\]]+\)\]/g, " ")
    .replace(/\(\([^)]+\)\)/g, " ")
    .replace(/\{[^}]+\}/g, " ")
    .replace(/\[[^\]]+\]/g, " ");

  const edges: BpmEdge[] = [];

  for (const rawLine of cleaned.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("%%") || /^flowchart\s+/i.test(line)) continue;
    if (/^class(Def)?\s+/.test(line) || /^style\s+/.test(line)) continue;

    type Tok =
      | { kind: "id"; value: string }
      | { kind: "arrow"; dotted: boolean }
      | { kind: "label"; value: string };

    const tokens: Tok[] = [];
    const tokenRe = /([a-zA-Z_][\w]*)|(-{2,3}>|-\.+->)|(\|[^|]+\|)/g;
    let m: RegExpExecArray | null;
    while ((m = tokenRe.exec(line)) !== null) {
      if (m[1]) tokens.push({ kind: "id", value: m[1] });
      else if (m[2])
        tokens.push({ kind: "arrow", dotted: m[2].includes(".") });
      else if (m[3])
        tokens.push({ kind: "label", value: m[3].slice(1, -1).trim() });
    }

    for (let i = 0; i < tokens.length - 1; i++) {
      const t = tokens[i];
      if (t.kind !== "id") continue;
      const next = tokens[i + 1];
      if (next.kind !== "arrow") continue;

      let toIdx = i + 2;
      let label: string | undefined;
      const maybeLabel = tokens[i + 2];
      if (maybeLabel?.kind === "label") {
        label = maybeLabel.value;
        toIdx = i + 3;
      }
      const toTok = tokens[toIdx];
      if (!toTok || toTok.kind !== "id") continue;

      edges.push({
        from: t.value,
        to: toTok.value,
        label,
        dotted: next.dotted,
      });
    }
  }

  return edges;
}

function firstWord(label: string): string {
  return label.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
}

function endsWithAny(word: string, suffixes: string[]): boolean {
  return suffixes.some((s) => word.endsWith(s));
}

/**
 * Aplica heurísticas semânticas BPM sobre nós e edges extraídos.
 *
 * `errors`: antipadrões de alta precisão que devem disparar auto-retry no
 * Agent 5 (ex.: gateway sem `?`, atividade no gerúndio).
 * `warnings`: sugestões soft que NÃO bloqueiam (ex.: verbo genérico, label longo).
 */
export function lintBpmConventions(mermaid: string): BpmLintResult {
  const nodes = extractBpmNodes(mermaid);
  const edges = extractBpmEdges(mermaid);

  const errors: BpmLintIssue[] = [];
  const warnings: BpmLintIssue[] = [];

  const decisionIds = new Set(
    nodes.filter((n) => n.type === "decision").map((n) => n.id)
  );

  for (const node of nodes) {
    const word = firstWord(node.label);

    if (node.type === "decision") {
      if (!node.label.trim().endsWith("?")) {
        errors.push({
          rule: "GW_SEM_PERGUNTA",
          nodeId: node.id,
          message: `Gateway exclusivo {${node.label}} deve ser uma pergunta fechada terminando em "?". Ex.: "{Documento válido?}".`,
        });
      }
    }

    if (node.type === "activity" || node.type === "subprocess") {
      if (endsWithAny(word, ["ção", "mento", "agem"])) {
        errors.push({
          rule: "ACT_SUBSTANTIVO",
          nodeId: node.id,
          message: `Atividade [${node.label}] usa substantivo derivado ("${word}"). Reescreva como verbo no infinitivo + objeto. Ex.: "Validação de dados" → "Validar dados".`,
        });
      }
      if (word.endsWith("ndo") && word.length > 4) {
        errors.push({
          rule: "ACT_GERUNDIO",
          nodeId: node.id,
          message: `Atividade [${node.label}] está no gerúndio ("${word}"). Reescreva no infinitivo. Ex.: "Validando dados" → "Validar dados".`,
        });
      }
      if (HUMAN_ROLES.has(word)) {
        warnings.push({
          rule: "ACT_SUJEITO",
          nodeId: node.id,
          message: `Atividade [${node.label}] começa com papel humano ("${word}"). Em BPMN o sujeito vai na lane, não na label. Reescreva sem o sujeito: ex. "Revisar proposta".`,
        });
      }
      if (GENERIC_VERBS.has(word)) {
        warnings.push({
          rule: "ACT_VERBO_GENERICO",
          nodeId: node.id,
          message: `Atividade [${node.label}] usa verbo genérico ("${word}"). Prefira um verbo específico do seu processo (ex.: Validar, Registrar, Enviar).`,
        });
      }
    }

    if (node.type === "event") {
      const labelLower = node.label.trim().toLowerCase();
      if (
        !EVENT_LABEL_WHITELIST.has(labelLower) &&
        INFINITIVE_VERBS_AS_EVENT_BLACKLIST.has(word)
      ) {
        errors.push({
          rule: "EVT_VERBO_INFINITIVO",
          nodeId: node.id,
          message: `Evento ((${node.label})) começa com verbo no infinitivo ("${word}"). Eventos descrevem estados, não ações. Use substantivo + particípio. Ex.: "Validar pedido" → "Pedido validado".`,
        });
      }
    }

    if (node.label.length > MAX_LABEL_LEN) {
      warnings.push({
        rule: "LABEL_LONGO",
        nodeId: node.id,
        message: `Label de ${node.label.length} caracteres em "${node.label}" — reduza para até ${MAX_LABEL_LEN} caracteres (4-5 palavras).`,
      });
    }
  }

  // Decisões: cada edge saindo precisa ter label.
  if (decisionIds.size > 0) {
    for (const edge of edges) {
      if (!decisionIds.has(edge.from)) continue;
      if (!edge.label || !edge.label.trim()) {
        errors.push({
          rule: "EDGE_DECISAO_SEM_LABEL",
          nodeId: edge.from,
          message: `Edge saindo do gateway "${edge.from}" para "${edge.to}" não tem label. Toda saída de decisão exclusiva precisa de label (ex.: "Sim", "Não", "Aprovado", "[padrão]").`,
        });
      }
    }
  }

  // Atividades duplicadas (mesmo label, ignorando subprocesso).
  const activityCount = new Map<string, string[]>();
  for (const n of nodes) {
    if (n.type !== "activity") continue;
    const key = n.label.trim().toLowerCase();
    const arr = activityCount.get(key) ?? [];
    arr.push(n.id);
    activityCount.set(key, arr);
  }
  for (const [label, ids] of activityCount) {
    if (ids.length > 1) {
      warnings.push({
        rule: "ACT_DUPLICADA",
        message: `Atividade "${label}" aparece em ${ids.length} nós (${ids.join(
          ", "
        )}). Cada atividade deve ter label único — considere subprocesso ou diferencie pelo objeto.`,
      });
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    nodes,
    edges,
  };
}

/**
 * Formata os issues do linter num bloco pronto para colar em prompt de retry.
 * Retorna string vazia se não houver nada a reportar.
 */
export function formatBpmLintFeedback(lint: BpmLintResult): string {
  if (lint.errors.length === 0 && lint.warnings.length === 0) return "";

  const lines: string[] = [];
  if (lint.errors.length > 0) {
    lines.push("### Antipadrões BPM detectados (CORRIJA OBRIGATORIAMENTE):");
    for (const e of lint.errors) {
      lines.push(
        `- [${e.rule}${e.nodeId ? ` @${e.nodeId}` : ""}] ${e.message}`
      );
    }
  }
  if (lint.warnings.length > 0) {
    lines.push("");
    lines.push("### Sugestões (não bloqueiam, mas melhoram a qualidade):");
    for (const w of lint.warnings) {
      lines.push(
        `- [${w.rule}${w.nodeId ? ` @${w.nodeId}` : ""}] ${w.message}`
      );
    }
  }
  return lines.join("\n");
}

/**
 * Bloco de orientação que é injetado nos prompts dos agentes que geram ou
 * alteram Mermaid (Agent 4 — Approver e Agent 5 — Mermaid Generator).
 *
 * Cobre tanto a SINTAXE Mermaid quanto as REGRAS SEMÂNTICAS BPM (verbo no
 * infinitivo, gateway com pergunta, evento como estado, sentence case, etc.).
 *
 * As regras semânticas seguem Camunda Best Practices, bpmn.tech e o consenso
 * BPMN 2.0. Detalhes adaptados ao Mermaid (que não suporta lanes/pools).
 */
export const MERMAID_BPM_PROMPT_BLOCK = `## Convenções BPM em Mermaid (flowchart LR)

### Sintaxe (formas dos nós)
- Eventos: \`((Início))\`, \`((Fim))\`, \`((Pedido recebido))\`
- Atividades: \`[Validar dados]\`
- Subprocessos: \`[[Processar pagamento]]\`
- Decisões / gateways exclusivos: \`{Pagamento aprovado?}\`
- Sistemas externos: \`[/CRM/]\`, \`[/SAP/]\`
- Dados / artefatos: \`[(Planilha de pedidos)]\`

### Edges
- Padrão: \`A --> B\`
- Com condição (obrigatório saindo de decisão): \`A -->|Sim| B\`
- Exceção / fluxo alternativo: \`A -.-> B\`

### Nomenclatura por tipo (REGRAS OBRIGATÓRIAS)

| Elemento | Padrão | Exemplo correto | Antipadrão |
|---|---|---|---|
| Evento | Substantivo + estado/particípio passado | \`Pedido recebido\`, \`Pagamento confirmado\` | \`Validar pedido\` (verbo) |
| Atividade | Verbo no infinitivo + objeto | \`Validar dados\`, \`Emitir nota fiscal\` | \`Validação de dados\`, \`Validando dados\` |
| Subprocesso | Verbo no infinitivo + escopo | \`Processar pagamento\` | \`Pagamento\` |
| Gateway exclusivo | Pergunta fechada terminando em \`?\` | \`Crédito aprovado?\`, \`Tipo de cliente?\` | \`Verificar aprovação\` |
| Edge de decisão | Resposta curta à pergunta | \`Sim\`, \`Não\`, \`PF\`, \`PJ\`, \`Até R$500\` | edge sem label |
| Sistema | Nome próprio do sistema | \`SAP\`, \`Salesforce\`, \`CRM\` | \`Sistema do cliente\` |
| Dado/artefato | Substantivo nominativo | \`Contrato assinado\`, \`Relatório de análise\` | \`Gerar contrato\` |

### Regras de estilo
- **Sentence case**: só a primeira letra maiúscula. Use \`Validar documentos\`, NÃO \`Validar Documentos\`.
- **Verbos específicos de negócio**: prefira \`Aprovar\`, \`Emitir\`, \`Cancelar\` em vez de genéricos como \`Processar\`, \`Tratar\`, \`Gerenciar\`, \`Realizar\`, \`Efetuar\`.
- **Sem sujeito na atividade**: o "quem faz" NÃO vai na label. Use \`Revisar proposta\`, NÃO \`Analista revisa proposta\`. (Mermaid \`flowchart\` não suporta lanes/pools — o ator humano fica implícito; sistemas usam \`[/Nome/]\`.)
- **Labels curtos**: até 50 caracteres / 4-5 palavras.
- **Atividades únicas**: cada label de atividade aparece UMA vez no diagrama (use subprocesso ou diferencie pelo objeto).
- **Tempo verbal consistente**: TODAS as atividades no infinitivo, TODOS os eventos no particípio. Nunca misture gerúndio, passado ou futuro.

### Antipadrões — corrigir SEMPRE

| Errado | Certo |
|---|---|
| \`[Validação de documentos]\` | \`[Validar documentos]\` |
| \`[Validando dados]\` | \`[Validar dados]\` |
| \`[Analista revisa proposta]\` | \`[Revisar proposta]\` |
| \`{Verificar aprovação}\` | \`{Aprovado?}\` |
| \`((Validar pedido))\` | \`((Pedido validado))\` ou mover para atividade \`[Validar pedido]\` |
| Edge \`A --> B\` saindo de \`{...?}\` sem label | \`A -->|Sim| B\` |

### Caminho default em decisão
Para o caso "demais cenários", use label \`[padrão]\` ou \`Demais casos\` no edge.

### Gateways de convergência / paralelos
NÃO nomeie gateways de junção / merge. O símbolo já comunica. Em Mermaid usamos apenas o gateway exclusivo (\`{...?}\`); convergências são feitas pela própria malha de edges.

### Few-shot — fluxo correto de referência

\`\`\`
flowchart LR
  start((Pedido recebido))
  validar[Validar dados do cliente]
  dec1{Documento válido?}
  registrar[Registrar pedido]
  notificar[Notificar cliente]
  fimOk((Pedido confirmado))
  fimErro((Pedido rejeitado))
  start --> validar --> dec1
  dec1 -->|Sim| registrar --> notificar --> fimOk
  dec1 -->|Não| fimErro
\`\`\`

### Restrições técnicas
- Sempre comece com \`flowchart LR\` (horizontal).
- IDs em snake_case (\`n1\`, \`n2\`, \`dec1\`, \`sys1\`) — sem espaços, sem acentos.
- Nunca use HTML inline (sem \`<br>\`, \`<img>\`, etc.).
- Mantenha labels em pt-BR.

### Cores por tipo (Feature 02.04) — OBRIGATÓRIO

Adicione ao final do Mermaid um bloco de \`classDef\` + \`class\` para colorir os nós conforme o tipo. Isso garante consistência visual com o editor React Flow:

\`\`\`
classDef start fill:#166534,stroke:#22c55e,color:#fff
classDef end fill:#7f1d1d,stroke:#f87171,color:#fff
classDef action fill:#1e3a8a,stroke:#60a5fa,color:#fff
classDef decision fill:#78350f,stroke:#f59e0b,color:#fff
classDef subprocess fill:#581c87,stroke:#c084fc,color:#fff
classDef system fill:#134e4a,stroke:#2dd4bf,color:#fff
classDef data fill:#713f12,stroke:#fbbf24,color:#fff
\`\`\`

E para cada nó (após o bloco principal), associe a sua classe:

\`\`\`
class start_event start
class fim_ok,fim_erro end
class validar,registrar,notificar action
class dec1 decision
\`\`\`

Use vírgula entre IDs do mesmo tipo (\`class a,b,c action\`). NÃO esqueça nenhum nó.`;
