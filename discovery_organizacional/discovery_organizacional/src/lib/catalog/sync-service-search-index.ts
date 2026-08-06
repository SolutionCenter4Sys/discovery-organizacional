import { pool } from "@/lib/db/pool";
import {
  composeFromCatalogService,
} from "@/lib/catalog/compose-service-document";
import {
  deleteServiceEmbeddings,
  upsertServiceEmbedding,
} from "@/lib/catalog/embed-service";
import { listCatalogDeliverables } from "@/lib/db/catalog-deliverables-queries";
import type { CatalogService } from "@/types/catalog";

async function resolveLinkNames(service: CatalogService): Promise<{
  system_names: string[];
  process_names: string[];
}> {
  const systemIds = service.system_ids ?? [];
  const processIds = service.process_ids ?? [];
  let system_names: string[] = [];
  let process_names: string[] = [];

  if (systemIds.length > 0) {
    const { rows } = await pool.query<{ name: string }>(
      `SELECT name FROM catalog_systems WHERE id = ANY($1::uuid[])`,
      [systemIds]
    );
    system_names = rows.map((r) => r.name);
  }
  if (processIds.length > 0) {
    const { rows } = await pool.query<{ name: string }>(
      `SELECT name FROM processes WHERE id = ANY($1::uuid[])`,
      [processIds]
    );
    process_names = rows.map((r) => r.name);
  }
  return { system_names, process_names };
}

/**
 * Recompõe search_text/content_hash e sincroniza embeddings.
 * Nunca lança — erros de embed são isolados.
 */
export async function syncServiceSearchIndex(
  service: CatalogService
): Promise<void> {
  try {
    if (!service.ativo) {
      await pool.query(
        `UPDATE catalog_services
         SET search_text = '', content_hash = NULL, updated_at = now()
         WHERE id = $1`,
        [service.id]
      );
      await deleteServiceEmbeddings(service.id);
      return;
    }

    const names = await resolveLinkNames(service);
    const deliverables =
      service.deliverables ??
      (await listCatalogDeliverables(service.id, service.organization_id));
    const doc = composeFromCatalogService(
      { ...service, deliverables },
      names
    );

    if (service.content_hash === doc.hash && service.search_text === doc.text) {
      return;
    }

    await pool.query(
      `UPDATE catalog_services
       SET search_text = $2, content_hash = $3, updated_at = now()
       WHERE id = $1`,
      [service.id, doc.text, doc.hash]
    );

    await upsertServiceEmbedding({
      organizationId: service.organization_id,
      serviceId: service.id,
      text: doc.text,
      contentHash: doc.hash,
      swallowErrors: true,
    });
  } catch (err) {
    console.error("[catalog-sync]", service.id, err);
  }
}
