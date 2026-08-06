import type { CatalogSlaUnidade, CatalogService } from "@/types/catalog";
import type { TokensDemandStatus } from "@/types/tokens";

export const SLA_UNIDADES: readonly CatalogSlaUnidade[] = [
  "horas_corridas",
  "dias_corridos",
  "dias_uteis",
] as const;

export type EffectiveSla = {
  valor: number;
  unidade: CatalogSlaUnidade;
  text: string | null;
};

/** Labels UI-SPEC: plural padrão. */
export function labelUnidade(unidade: CatalogSlaUnidade, valor = 2): string {
  const singular = valor === 1;
  switch (unidade) {
    case "horas_corridas":
      return singular ? "hora (corrida)" : "horas (corridas)";
    case "dias_corridos":
      return singular ? "dia corrido" : "dias corridos";
    case "dias_uteis":
      return singular ? "dia útil" : "dias úteis";
  }
}

export function formatSla(valor: number, unidade: CatalogSlaUnidade): string {
  return `${valor} ${labelUnidade(unidade, valor)}`;
}

/**
 * Calcula prazo a partir de `start`.
 * dias_uteis: pula sáb/dom apenas — sem feriados BR.
 */
export function computeSlaDueAt(
  start: Date,
  valor: number,
  unidade: CatalogSlaUnidade
): Date {
  const due = new Date(start.getTime());
  if (unidade === "horas_corridas") {
    due.setTime(due.getTime() + valor * 60 * 60 * 1000);
    return due;
  }
  if (unidade === "dias_corridos") {
    due.setUTCDate(due.getUTCDate() + valor);
    return due;
  }
  // dias_uteis — skip Sat/Sun only
  let remaining = valor;
  while (remaining > 0) {
    due.setUTCDate(due.getUTCDate() + 1);
    const day = due.getUTCDay(); // 0=Sun .. 6=Sat
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return due;
}

export function isSlaOverdue(opts: {
  dueAt: Date | string | null | undefined;
  status: TokensDemandStatus;
  now?: Date;
}): boolean {
  if (opts.status === "concluida" || opts.status === "cancelada") return false;
  if (opts.dueAt == null || opts.dueAt === "") return false;
  const due =
    opts.dueAt instanceof Date ? opts.dueAt : new Date(opts.dueAt);
  if (Number.isNaN(due.getTime())) return false;
  const now = opts.now ?? new Date();
  return now.getTime() > due.getTime();
}

type SlaFields = Pick<
  CatalogService,
  "sla_valor" | "sla_unidade" | "sla_text"
>;

function hasTypedSla(s: SlaFields): s is SlaFields & {
  sla_valor: number;
  sla_unidade: CatalogSlaUnidade;
} {
  return s.sla_valor != null && s.sla_unidade != null;
}

/** Herança D-06: tipado do filho; se null e parent tipado → parent. */
export function resolveEffectiveSla(
  service: SlaFields,
  parent?: SlaFields | null
): EffectiveSla | null {
  if (hasTypedSla(service)) {
    return {
      valor: service.sla_valor,
      unidade: service.sla_unidade,
      text: service.sla_text,
    };
  }
  if (parent && hasTypedSla(parent)) {
    return {
      valor: parent.sla_valor,
      unidade: parent.sla_unidade,
      text: parent.sla_text,
    };
  }
  return null;
}
