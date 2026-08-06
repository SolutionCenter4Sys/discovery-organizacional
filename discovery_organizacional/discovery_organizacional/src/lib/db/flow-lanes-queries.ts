/**
 * CRUD de lanes (Feature 02.06).
 */
import { pool } from "./pool";
import type { FlowLane, LaneType } from "@/types";

type Row = {
  id: string;
  flowchart_id: string;
  area_id: string | null;
  label: string;
  order_index: number;
  height_px: number;
  lane_type: LaneType;
  created_at: string;
  updated_at: string;
};

function rowToLane(row: Row): FlowLane {
  return {
    id: row.id,
    flowchart_id: row.flowchart_id,
    area_id: row.area_id,
    label: row.label,
    order_index: row.order_index,
    height_px: row.height_px,
    lane_type: row.lane_type,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function listFlowLanes(flowchartId: string): Promise<FlowLane[]> {
  const { rows } = await pool.query<Row>(
    `SELECT * FROM flow_lanes WHERE flowchart_id = $1 ORDER BY order_index ASC`,
    [flowchartId]
  );
  return rows.map(rowToLane);
}

export interface CreateLaneInput {
  flowchart_id: string;
  area_id?: string | null;
  label: string;
  order_index: number;
  height_px?: number;
  lane_type?: LaneType;
}

export async function createFlowLane(
  input: CreateLaneInput
): Promise<FlowLane> {
  const { rows } = await pool.query<Row>(
    `INSERT INTO flow_lanes (
       flowchart_id, area_id, label, order_index, height_px, lane_type
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      input.flowchart_id,
      input.area_id ?? null,
      input.label,
      input.order_index,
      input.height_px ?? 160,
      input.lane_type ?? "area",
    ]
  );
  return rowToLane(rows[0]);
}

export interface UpdateLaneInput {
  id: string;
  label?: string;
  order_index?: number;
  height_px?: number;
  lane_type?: LaneType;
  area_id?: string | null;
}

export async function updateFlowLane(
  input: UpdateLaneInput
): Promise<FlowLane | null> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  const set = (k: string, v: unknown) => {
    fields.push(`${k} = $${i++}`);
    values.push(v);
  };
  if (input.label !== undefined) set("label", input.label);
  if (input.order_index !== undefined) set("order_index", input.order_index);
  if (input.height_px !== undefined) set("height_px", input.height_px);
  if (input.lane_type !== undefined) set("lane_type", input.lane_type);
  if (input.area_id !== undefined) set("area_id", input.area_id);

  if (fields.length === 0) {
    const { rows } = await pool.query<Row>(
      `SELECT * FROM flow_lanes WHERE id = $1`,
      [input.id]
    );
    return rows[0] ? rowToLane(rows[0]) : null;
  }
  values.push(input.id);
  const { rows } = await pool.query<Row>(
    `UPDATE flow_lanes SET ${fields.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0] ? rowToLane(rows[0]) : null;
}

export async function deleteFlowLane(id: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `DELETE FROM flow_lanes WHERE id = $1`,
    [id]
  );
  return (rowCount ?? 0) > 0;
}
