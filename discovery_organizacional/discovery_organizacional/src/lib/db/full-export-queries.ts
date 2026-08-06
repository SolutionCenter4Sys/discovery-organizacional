import { pool } from "./pool";
import type {
  Campaign,
  ConsolidatedInput,
  Document,
  Process,
  ProcessFlowchart,
  ProcessScore,
  QuestionResponse,
} from "@/types";

export interface FullExportFlowchart {
  process_id: string;
  version: number;
  status: ProcessFlowchart["status"];
  mermaid_definition: string | null;
  systems: string[];
  consolidated_input: ConsolidatedInput;
  approved_at: string | null;
  updated_at: string;
}

export interface FullExportToBe {
  process_id: string;
  automation_percentage?: number;
  estimated_dev_hours?: number;
  recommended_stack?: string;
  automatable_steps?: Array<{
    step_order?: number;
    original_description?: string;
    automation_description?: string;
    tool?: string;
    complexity?: "low" | "medium" | "high";
    saving_hours_monthly?: number;
    justification?: string;
  }>;
  requires_human?: Array<{
    step_order?: number;
    description?: string;
    reason?: string;
  }>;
  quick_wins?: string[];
  implementation_phases?: Array<{
    phase?: number;
    description?: string;
    estimated_weeks?: number;
  }>;
}

export interface FullExportPayload {
  generated_at: string;
  processes: (Process & { scores: ProcessScore | null })[];
  campaigns: Campaign[];
  responses: QuestionResponse[];
  flowcharts: FullExportFlowchart[];
  documents: Document[];
  toBe: FullExportToBe[];
  responseCounts: Record<string, number>;
  flowchartVersionCounts: Record<string, number>;
}

const PROCESS_WITH_SCORES_SQL = `
  SELECT p.*,
    COALESCE(NULLIF(p.area_name, ''), c.name) AS area_name,
    row_to_json(s.*) AS scores
  FROM processes p
  LEFT JOIN scores s ON s.process_id = p.id
  LEFT JOIN campaigns c ON c.id = p.campaign_id
  WHERE p.id = ANY($1::uuid[])
  ORDER BY p.created_at DESC
`;

function attachScore(
  row: Record<string, unknown>
): Process & { scores: ProcessScore | null } {
  const typed = row as unknown as Process & { scores: ProcessScore | null };
  const { scores, ...process } = typed;
  return { ...(process as Process), scores: scores ?? null };
}

export async function getProcessesFullExport(
  processIds: string[]
): Promise<FullExportPayload> {
  if (!processIds.length) {
    return {
      generated_at: new Date().toISOString(),
      processes: [],
      campaigns: [],
      responses: [],
      flowcharts: [],
      documents: [],
      toBe: [],
      responseCounts: {},
      flowchartVersionCounts: {},
    };
  }

  const [
    processesRes,
    responsesRes,
    flowchartsRes,
    documentsRes,
    flowchartVersionRes,
    toBeRes,
  ] = await Promise.all([
    pool.query(PROCESS_WITH_SCORES_SQL, [processIds]),
    pool.query<QuestionResponse>(
      `SELECT * FROM responses
        WHERE process_id = ANY($1::uuid[])
        ORDER BY process_id, question_number`,
      [processIds]
    ),
    pool.query<FullExportFlowchart>(
      `SELECT process_id, version, status, mermaid_definition,
              systems, consolidated_input, approved_at, updated_at
         FROM process_flowcharts
        WHERE process_id = ANY($1::uuid[])
          AND status <> 'superseded'
        ORDER BY process_id, version DESC`,
      [processIds]
    ),
    pool.query<Document>(
      `SELECT * FROM documents
        WHERE process_id = ANY($1::uuid[])
        ORDER BY process_id, uploaded_at DESC`,
      [processIds]
    ),
    pool.query<{ process_id: string; cnt: string }>(
      `SELECT process_id, COUNT(*)::text AS cnt
         FROM process_flowcharts
        WHERE process_id = ANY($1::uuid[])
        GROUP BY process_id`,
      [processIds]
    ),
    pool.query<{ process_id: string; metadata: Record<string, unknown> | null }>(
      `SELECT DISTINCT ON (process_id) process_id, metadata
         FROM chat_messages
        WHERE process_id = ANY($1::uuid[])
          AND metadata ? 'to_be_analysis'
        ORDER BY process_id, created_at DESC`,
      [processIds]
    ),
  ]);

  const processes = processesRes.rows.map(attachScore);

  const campaignIds = Array.from(
    new Set(processes.map((p) => p.campaign_id).filter(Boolean))
  );

  const campaignsRes = campaignIds.length
    ? await pool.query<Campaign>(
        `SELECT * FROM campaigns WHERE id = ANY($1::uuid[]) ORDER BY name`,
        [campaignIds]
      )
    : { rows: [] };

  const responseCounts: Record<string, number> = {};
  for (const r of responsesRes.rows) {
    responseCounts[r.process_id] = (responseCounts[r.process_id] ?? 0) + 1;
  }

  const flowchartVersionCounts: Record<string, number> = {};
  for (const r of flowchartVersionRes.rows) {
    flowchartVersionCounts[r.process_id] = Number(r.cnt);
  }

  const toBe: FullExportToBe[] = toBeRes.rows
    .map((row) => {
      const meta = row.metadata as Record<string, unknown> | null;
      const analysis = meta?.["to_be_analysis"] as
        | Record<string, unknown>
        | undefined;
      if (!analysis) return null;
      return { process_id: row.process_id, ...(analysis as object) } as FullExportToBe;
    })
    .filter((v): v is FullExportToBe => v !== null);

  return {
    generated_at: new Date().toISOString(),
    processes,
    campaigns: campaignsRes.rows,
    responses: responsesRes.rows,
    flowcharts: flowchartsRes.rows,
    documents: documentsRes.rows,
    toBe,
    responseCounts,
    flowchartVersionCounts,
  };
}
