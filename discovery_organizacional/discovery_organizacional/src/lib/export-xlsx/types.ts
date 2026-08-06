import type {
  Campaign,
  Document,
  Process,
  ProcessScore,
  QuestionResponse,
} from "@/types";
import type {
  FullExportFlowchart,
  FullExportToBe,
} from "@/lib/db/full-export-queries";

export type ProcessWithScore = Process & { scores: ProcessScore | null };

export interface FullExportPayload {
  generated_at: string;
  processes: ProcessWithScore[];
  campaigns: Campaign[];
  responses: QuestionResponse[];
  flowcharts: FullExportFlowchart[];
  documents: Document[];
  toBe: FullExportToBe[];
  responseCounts: Record<string, number>;
  flowchartVersionCounts: Record<string, number>;
}

export interface ExportFilterContext {
  search: string;
  status: string;
  totalInDatabase: number;
}

/** Default global ROI/FTE config used when a process has no per-process override. */
export interface RoiDefaults {
  hourly_rate_area: number;
  hourly_rate_dev: number;
  hours_to_build: number;
  working_hours_month: number;
}

export const DEFAULT_ROI: RoiDefaults = {
  hourly_rate_area: 50,
  hourly_rate_dev: 150,
  hours_to_build: 80,
  working_hours_month: 168,
};
