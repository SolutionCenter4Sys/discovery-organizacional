import type {
  ProcessElementKind,
  ProcessModel,
  ProcessModelEdge,
  ProcessModelElement,
} from "./types";

const ACTIVITY_VERB_START =
  /^(preparar|agendar|realizar|enviar|analisar|validar|notificar|registrar|executar|gerar|comparar|revisar|aprovar|encerrar|aguardar|medir|formalizar)\b/i;

const GATEWAY_QUESTION =
  /\?$/;

const NOUN_GATEWAY =
  /^(final|início|inicio|fim|tipo|score|plano)\b/i;

function slugifyId(label: string, index: number): string {
  const base = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 24);
  return base ? `${base}_${index}` : `node_${index}`;
}

function normalizeActivityLabel(label: string): string {
  let t = label.trim();
  if (/^cliente\s+/i.test(t)) {
    t = t.replace(/^cliente\s+/i, "");
  }
  if (/^(o|a)\s+pmo\s+/i.test(t)) {
    t = t.replace(/^(o|a)\s+pmo\s+/i, "");
  }
  if (!/^[a-zà-ú]/i.test(t)) return t;
  const first = t.split(/\s+/)[0]?.toLowerCase();
  if (first && !first.endsWith("ar") && !first.endsWith("er") && !first.endsWith("ir")) {
    if (t.toLowerCase().startsWith("prepara")) return `Preparar ${t.replace(/^preparação\s*/i, "")}`.trim();
  }
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function normalizeGatewayLabel(label: string): string {
  let t = label.trim().replace(/\?$/, "").trim();
  if (/^(é|e)\s/i.test(t)) return `${t}?`;
  if (/^(se|caso)\s/i.test(t)) {
    t = t.replace(/^(se|caso)\s+/i, "");
  }
  if (!GATEWAY_QUESTION.test(t)) {
    if (NOUN_GATEWAY.test(t)) {
      return `É ${t.toLowerCase()}?`;
    }
    return `${t}?`;
  }
  return t;
}

function shouldBeActivity(label: string, kind: ProcessElementKind): boolean {
  if (kind !== "gateway_exclusive") return false;
  if (ACTIVITY_VERB_START.test(label.trim())) return true;
  if (/^(preparar|agendar|aguardar|enviar|analisar|validar|notificar)/i.test(label)) {
    return true;
  }
  return false;
}

function shouldBeGateway(label: string, kind: ProcessElementKind): boolean {
  if (kind !== "activity") return false;
  if (GATEWAY_QUESTION.test(label.trim())) return true;
  if (/^(é|e)\s.+\?$/i.test(label.trim())) return true;
  return false;
}

/** Corrige classificação activity vs gateway e normaliza labels BPMN. */
export function enforceBpmnProcessModel(model: ProcessModel): ProcessModel {
  const elements: ProcessModelElement[] = [];
  const idRemap = new Map<string, string>();

  model.elements.forEach((el, idx) => {
    let kind = el.kind;
    let label = el.label.trim();

    if (shouldBeActivity(label, kind)) {
      kind = "activity";
    } else if (shouldBeGateway(label, kind)) {
      kind = "gateway_exclusive";
    }

    switch (kind) {
      case "activity":
        label = normalizeActivityLabel(label);
        break;
      case "gateway_exclusive":
        label = normalizeGatewayLabel(label);
        break;
      case "start_event":
      case "end_event":
      case "wait_event":
        label = label.charAt(0).toUpperCase() + label.slice(1);
        break;
      default:
        break;
    }

    const id = el.id?.trim() || slugifyId(label, idx);
    idRemap.set(el.id, id);

    elements.push({ ...el, id, kind, label });
  });

  const edges: ProcessModelEdge[] = model.edges.map((e) => ({
    ...e,
    from: idRemap.get(e.from) ?? e.from,
    to: idRemap.get(e.to) ?? e.to,
    label: e.label?.trim() || undefined,
  }));

  return {
    meta: model.meta,
    elements,
    edges,
  };
}

export function validateProcessModelStructure(model: ProcessModel): string[] {
  const errors: string[] = [];
  const ids = new Set(model.elements.map((e) => e.id));

  for (const e of model.edges) {
    if (!ids.has(e.from)) errors.push(`Edge from desconhecido: ${e.from}`);
    if (!ids.has(e.to)) errors.push(`Edge to desconhecido: ${e.to}`);
  }

  const gateways = model.elements.filter((e) => e.kind === "gateway_exclusive");
  for (const g of gateways) {
    if (!g.label.endsWith("?")) {
      errors.push(`Gateway sem '?': ${g.label}`);
    }
    const out = model.edges.filter((e) => e.from === g.id);
    if (out.length < 2) {
      errors.push(`Gateway ${g.id} com menos de 2 saídas`);
    }
  }

  const activities = model.elements.filter((e) => e.kind === "activity");
  for (const a of activities) {
    if (/^(cliente|pmo|analista|gerente)\s+/i.test(a.label)) {
      errors.push(`Atividade com sujeito na label: ${a.label}`);
    }
  }

  return errors;
}
