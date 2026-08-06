import { getOpenAI } from "@/lib/agents/openai-client";
import { pool } from "@/lib/db/pool";
import {
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
} from "@/lib/catalog/compose-service-document";

function toVectorLiteral(values: number[]): string {
  return `[${values.join(",")}]`;
}

export async function deleteServiceEmbeddings(serviceId: string): Promise<void> {
  await pool.query(
    `DELETE FROM catalog_service_embeddings WHERE service_id = $1`,
    [serviceId]
  );
}

/**
 * Upsert embedding primary. Falhas de OpenAI/DB são logadas e não propagadas
 * quando `swallowErrors` (default true) — human-first CRUD.
 */
export async function upsertServiceEmbedding(opts: {
  organizationId: string;
  serviceId: string;
  text: string;
  contentHash: string;
  swallowErrors?: boolean;
}): Promise<{ ok: boolean; skipped?: boolean }> {
  const swallow = opts.swallowErrors !== false;
  try {
    if (!process.env.OPENAI_API_KEY) {
      console.warn(
        "[catalog-embed] OPENAI_API_KEY ausente — skip embed service=",
        opts.serviceId
      );
      return { ok: false, skipped: true };
    }

    const existing = await pool.query<{ content_hash: string }>(
      `SELECT content_hash FROM catalog_service_embeddings
       WHERE service_id = $1 AND chunk_kind = 'primary' AND model = $2`,
      [opts.serviceId, EMBEDDING_MODEL]
    );
    if (existing.rows[0]?.content_hash === opts.contentHash) {
      return { ok: true, skipped: true };
    }

    const openai = getOpenAI();
    const emb = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: opts.text.replace(/\n/g, " "),
      encoding_format: "float",
    });
    const vector = emb.data[0]?.embedding;
    if (!vector || vector.length !== EMBEDDING_DIMENSIONS) {
      throw new Error(
        `Embedding inválido (dims=${vector?.length ?? 0}, esperado ${EMBEDDING_DIMENSIONS})`
      );
    }

    await pool.query(
      `INSERT INTO catalog_service_embeddings
         (organization_id, service_id, chunk_kind, model, dimensions, content_hash, embedding)
       VALUES ($1, $2, 'primary', $3, $4, $5, $6::vector)
       ON CONFLICT (service_id, chunk_kind, model)
       DO UPDATE SET
         content_hash = EXCLUDED.content_hash,
         embedding = EXCLUDED.embedding,
         dimensions = EXCLUDED.dimensions,
         organization_id = EXCLUDED.organization_id,
         created_at = now()`,
      [
        opts.organizationId,
        opts.serviceId,
        EMBEDDING_MODEL,
        EMBEDDING_DIMENSIONS,
        opts.contentHash,
        toVectorLiteral(vector),
      ]
    );
    return { ok: true };
  } catch (err) {
    console.error("[catalog-embed]", opts.serviceId, err);
    if (!swallow) throw err;
    return { ok: false };
  }
}
