/**
 * Hybrid retrieval: lexical (tsvector + trigram) + semantic (pgvector).
 */
import { pool } from "@/lib/db/pool";
import { getOrganizationId } from "@/lib/org/context";
import { EMBEDDING_MODEL } from "@/lib/catalog/compose-service-document";
import type { CatalogServiceComplexity } from "@/types/catalog";

export interface RetrievalCandidate {
  id: string;
  nome: string;
  score: number;
  lex_score: number;
  sem_score: number;
}

export interface HybridRetrieveOpts {
  organizationId?: string;
  utterance: string;
  queryEmbedding?: number[] | null;
  areaId?: string;
  complexidade?: CatalogServiceComplexity;
  topK?: number;
}

function toVectorLiteral(values: number[]): string {
  return `[${values.join(",")}]`;
}

/** Exposto para testes — Reciprocal Rank Fusion. */
export function rrfScore(rank: number, k = 60): number {
  return 1 / (k + rank);
}

export async function hybridRetrieveCatalogServices(
  opts: HybridRetrieveOpts
): Promise<RetrievalCandidate[]> {
  const org = opts.organizationId ?? getOrganizationId();
  const topK = opts.topK ?? 8;
  const fetchN = Math.max(topK * 3, 24);
  const utterance = opts.utterance.trim();
  if (!utterance) return [];

  const lexParams: unknown[] = [org, utterance];
  let lexExtra = "";
  let i = 3;
  if (opts.areaId) {
    lexExtra += ` AND s.area_id = $${i++}`;
    lexParams.push(opts.areaId);
  }
  if (opts.complexidade) {
    lexExtra += ` AND s.complexidade = $${i++}`;
    lexParams.push(opts.complexidade);
  }
  lexParams.push(fetchN);

  const { rows: lexRows } = await pool.query<{
    id: string;
    nome: string;
    lex_score: number;
  }>(
    `SELECT s.id, s.nome,
            GREATEST(
              coalesce(ts_rank_cd(s.search_tsv, plainto_tsquery('portuguese', $2)), 0),
              coalesce(similarity(s.nome, $2), 0),
              coalesce(similarity(s.search_text, $2), 0)
            ) AS lex_score
     FROM catalog_services s
     WHERE s.organization_id = $1
       AND s.ativo = true
       ${lexExtra}
       AND (
         s.search_tsv @@ plainto_tsquery('portuguese', $2)
         OR s.nome % $2
         OR s.search_text % $2
         OR EXISTS (
           SELECT 1 FROM unnest(s.frases_gatilho) g WHERE g ILIKE '%' || $2 || '%'
         )
       )
     ORDER BY lex_score DESC
     LIMIT $${i}`,
    lexParams
  );

  let semRows: { id: string; nome: string; sem_score: number }[] = [];
  if (opts.queryEmbedding && opts.queryEmbedding.length > 0) {
    const semParams: unknown[] = [
      org,
      toVectorLiteral(opts.queryEmbedding),
      EMBEDDING_MODEL,
    ];
    let semExtra = "";
    let j = 4;
    if (opts.areaId) {
      semExtra += ` AND s.area_id = $${j++}`;
      semParams.push(opts.areaId);
    }
    if (opts.complexidade) {
      semExtra += ` AND s.complexidade = $${j++}`;
      semParams.push(opts.complexidade);
    }
    semParams.push(fetchN);

    const { rows } = await pool.query<{
      id: string;
      nome: string;
      sem_score: number;
    }>(
      `SELECT s.id, s.nome,
              (1 - (e.embedding <=> $2::vector)) AS sem_score
       FROM catalog_service_embeddings e
       JOIN catalog_services s ON s.id = e.service_id
       WHERE e.organization_id = $1
         AND e.chunk_kind = 'primary'
         AND e.model = $3
         AND s.ativo = true
         ${semExtra}
       ORDER BY e.embedding <=> $2::vector
       LIMIT $${j}`,
      semParams
    );
    semRows = rows;
  }

  const fused = new Map<
    string,
    { nome: string; lex: number; sem: number; rrf: number }
  >();

  lexRows.forEach((row, idx) => {
    const cur = fused.get(row.id) ?? {
      nome: row.nome,
      lex: 0,
      sem: 0,
      rrf: 0,
    };
    cur.nome = row.nome;
    cur.lex = Number(row.lex_score) || 0;
    cur.rrf += rrfScore(idx + 1);
    fused.set(row.id, cur);
  });

  semRows.forEach((row, idx) => {
    const cur = fused.get(row.id) ?? {
      nome: row.nome,
      lex: 0,
      sem: 0,
      rrf: 0,
    };
    cur.nome = row.nome;
    cur.sem = Number(row.sem_score) || 0;
    cur.rrf += rrfScore(idx + 1);
    fused.set(row.id, cur);
  });

  return [...fused.entries()]
    .map(([id, v]) => ({
      id,
      nome: v.nome,
      score: v.rrf,
      lex_score: v.lex,
      sem_score: v.sem,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
