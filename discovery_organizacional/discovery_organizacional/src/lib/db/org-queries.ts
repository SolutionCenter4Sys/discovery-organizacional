import { pool } from "./pool";
import type { Organization } from "@/types/catalog";

export async function getOrganizationById(
  id: string
): Promise<Organization | null> {
  try {
    const { rows } = await pool.query<Organization>(
      `SELECT id, name, slug, created_at, updated_at
       FROM organizations
       WHERE id = $1`,
      [id]
    );
    return rows[0] ?? null;
  } catch {
    return null;
  }
}
