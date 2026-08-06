import { describe, expect, it } from "vitest";
import {
  computeSlaDueAt,
  formatSla,
  isSlaOverdue,
  resolveEffectiveSla,
} from "./sla";

describe("formatSla", () => {
  it('formatSla(2, "dias_uteis") contém 2 e "dias úteis"', () => {
    const s = formatSla(2, "dias_uteis");
    expect(s).toContain("2");
    expect(s).toContain("dias úteis");
  });

  it('formatSla(1, "horas_corridas") usa singular', () => {
    expect(formatSla(1, "horas_corridas")).toBe("1 hora (corrida)");
  });

  it("pluraliza dias corridos", () => {
    expect(formatSla(3, "dias_corridos")).toBe("3 dias corridos");
    expect(formatSla(1, "dias_corridos")).toBe("1 dia corrido");
  });
});

describe("computeSlaDueAt", () => {
  it("dias_uteis: sexta + 1 → segunda (pula sáb/dom)", () => {
    // Friday 2026-07-31 12:00 UTC
    const fri = new Date(Date.UTC(2026, 6, 31, 12, 0, 0));
    expect(fri.getUTCDay()).toBe(5);
    const due = computeSlaDueAt(fri, 1, "dias_uteis");
    expect(due.getUTCDay()).toBe(1); // Monday
    expect(due.getUTCFullYear()).toBe(2026);
    expect(due.getUTCMonth()).toBe(7); // August
    expect(due.getUTCDate()).toBe(3);
  });

  it("horas_corridas: wall-clock +N hours", () => {
    const start = new Date(Date.UTC(2026, 0, 1, 10, 0, 0));
    const due = computeSlaDueAt(start, 8, "horas_corridas");
    expect(due.getTime()).toBe(start.getTime() + 8 * 60 * 60 * 1000);
  });

  it("dias_corridos: +N calendar days", () => {
    const start = new Date(Date.UTC(2026, 0, 1, 10, 0, 0));
    const due = computeSlaDueAt(start, 3, "dias_corridos");
    expect(due.getUTCDate()).toBe(4);
    expect(due.getUTCMonth()).toBe(0);
  });
});

describe("isSlaOverdue", () => {
  const past = new Date(Date.UTC(2020, 0, 1));
  const now = new Date(Date.UTC(2026, 6, 31));

  it.each(["criada", "priorizada", "executada"] as const)(
    "status %s com due passado → true",
    (status) => {
      expect(isSlaOverdue({ dueAt: past, status, now })).toBe(true);
    }
  );

  it.each(["concluida", "cancelada"] as const)(
    "status %s nunca overdue (D-01)",
    (status) => {
      expect(isSlaOverdue({ dueAt: past, status, now })).toBe(false);
    }
  );

  it("dueAt null → false", () => {
    expect(
      isSlaOverdue({ dueAt: null, status: "criada", now })
    ).toBe(false);
  });
});

describe("resolveEffectiveSla", () => {
  const parent = {
    sla_valor: 2,
    sla_unidade: "dias_uteis" as const,
    sla_text: "pai",
  };
  const childNull = {
    sla_valor: null,
    sla_unidade: null,
    sla_text: null,
  };
  const childTyped = {
    sla_valor: 8,
    sla_unidade: "horas_corridas" as const,
    sla_text: "filho",
  };

  it("filho sem tipado + parent tipado → herda parent (D-06)", () => {
    expect(resolveEffectiveSla(childNull, parent)).toEqual({
      valor: 2,
      unidade: "dias_uteis",
      text: "pai",
    });
  });

  it("filho tipado → usa filho", () => {
    expect(resolveEffectiveSla(childTyped, parent)).toEqual({
      valor: 8,
      unidade: "horas_corridas",
      text: "filho",
    });
  });

  it("sem tipado e sem parent → null", () => {
    expect(resolveEffectiveSla(childNull)).toBeNull();
  });
});
