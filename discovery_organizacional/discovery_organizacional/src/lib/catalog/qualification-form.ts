import { randomUUID } from "crypto";
import type {
  QualificationField,
  QualificationFieldType,
} from "@/types/catalog";

export const QUALIFICATION_FIELD_TYPES: readonly QualificationFieldType[] = [
  "text",
  "select",
  "boolean",
  "number",
] as const;

export type QualificationAnswers = Record<
  string,
  string | number | boolean | null
>;

const TYPE_SET = new Set<string>(QUALIFICATION_FIELD_TYPES);

export function migrateFromPerguntas(perguntas: string[]): QualificationField[] {
  return perguntas
    .map((p) => p.trim())
    .filter(Boolean)
    .map((label) => ({
      id: randomUUID(),
      type: "text" as const,
      label,
      required: true,
    }));
}

export function normalizeSchema(raw: unknown): QualificationField[] {
  if (!Array.isArray(raw)) return [];
  const out: QualificationField[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const type = String(row.type ?? "");
    if (!TYPE_SET.has(type)) continue;
    const label = String(row.label ?? "").trim();
    if (!label) continue;
    const field: QualificationField = {
      id: String(row.id ?? randomUUID()),
      type: type as QualificationFieldType,
      label,
      required: Boolean(row.required),
    };
    if (field.type === "select") {
      const opts = Array.isArray(row.options)
        ? row.options.map((o) => String(o).trim()).filter(Boolean)
        : [];
      field.options = opts;
    }
    out.push(field);
  }
  return out;
}

export function isQualificationIncomplete(
  schema: QualificationField[],
  answers: QualificationAnswers | null | undefined
): boolean {
  const a = answers ?? {};
  for (const field of schema) {
    if (!field.required) continue;
    const v = a[field.id];
    if (v === null || v === undefined) return true;
    if (typeof v === "string" && v.trim() === "") return true;
    if (field.type === "boolean" && typeof v !== "boolean") return true;
    if (field.type === "number" && (typeof v !== "number" || Number.isNaN(v))) {
      return true;
    }
  }
  return false;
}

export function schemaToPerguntasLabels(schema: QualificationField[]): string[] {
  return schema.map((f) => f.label);
}
