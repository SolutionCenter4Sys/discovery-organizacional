/**
 * CRUD de comentários em nós do fluxograma (Feature 02.03).
 *
 * Tabela `flow_node_comments` criada na migration 010.
 * `node_id` NULL = comentário global do fluxo.
 */
import { pool } from "./pool";
import type {
  CommentType,
  FlowNodeComment,
  FlowReference,
  SourceAttribution,
} from "@/types";

type Row = {
  id: string;
  flowchart_id: string;
  node_id: string | null;
  text: string;
  type: CommentType | null;
  source: SourceAttribution;
  author_id: string | null;
  references_jsonb: FlowReference[] | null;
  created_at: string;
  updated_at: string;
};

function rowToComment(row: Row): FlowNodeComment {
  return {
    id: row.id,
    flowchart_id: row.flowchart_id,
    node_id: row.node_id,
    text: row.text,
    type: row.type,
    source: row.source,
    author_id: row.author_id,
    references_jsonb: row.references_jsonb ?? [],
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function listFlowComments(
  flowchartId: string
): Promise<FlowNodeComment[]> {
  const { rows } = await pool.query<Row>(
    `SELECT *
       FROM flow_node_comments
      WHERE flowchart_id = $1
      ORDER BY created_at ASC`,
    [flowchartId]
  );
  return rows.map(rowToComment);
}

export interface CreateFlowCommentInput {
  flowchart_id: string;
  node_id: string | null;
  text: string;
  type?: CommentType | null;
  source?: SourceAttribution;
  author_id?: string | null;
  references_jsonb?: FlowReference[];
}

export async function createFlowComment(
  input: CreateFlowCommentInput
): Promise<FlowNodeComment> {
  const { rows } = await pool.query<Row>(
    `INSERT INTO flow_node_comments (
       flowchart_id, node_id, text, type, source, author_id, references_jsonb
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      input.flowchart_id,
      input.node_id,
      input.text,
      input.type ?? null,
      input.source ?? "human",
      input.author_id ?? null,
      JSON.stringify(input.references_jsonb ?? []),
    ]
  );
  return rowToComment(rows[0]);
}

export interface UpdateFlowCommentInput {
  id: string;
  text?: string;
  type?: CommentType | null;
  source?: SourceAttribution;
  references_jsonb?: FlowReference[];
}

export async function updateFlowComment(
  input: UpdateFlowCommentInput
): Promise<FlowNodeComment | null> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  const set = (k: string, v: unknown) => {
    fields.push(`${k} = $${i++}`);
    values.push(v);
  };
  if (input.text !== undefined) set("text", input.text);
  if (input.type !== undefined) set("type", input.type);
  if (input.source !== undefined) set("source", input.source);
  if (input.references_jsonb !== undefined)
    set("references_jsonb", JSON.stringify(input.references_jsonb));

  if (fields.length === 0) {
    const { rows } = await pool.query<Row>(
      `SELECT * FROM flow_node_comments WHERE id = $1`,
      [input.id]
    );
    return rows[0] ? rowToComment(rows[0]) : null;
  }

  values.push(input.id);
  const { rows } = await pool.query<Row>(
    `UPDATE flow_node_comments
        SET ${fields.join(", ")}
      WHERE id = $${i}
      RETURNING *`,
    values
  );
  return rows[0] ? rowToComment(rows[0]) : null;
}

export async function deleteFlowComment(id: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `DELETE FROM flow_node_comments WHERE id = $1`,
    [id]
  );
  return (rowCount ?? 0) > 0;
}
