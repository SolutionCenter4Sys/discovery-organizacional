import { pool } from "./pool";
import { AuthError, type Role } from "./require-auth";

export async function assertProcessAccess(
  userId: string,
  processId: string,
  role: Role
): Promise<void> {
  if (role === "admin" || role === "analista") return;

  const { rows } = await pool.query<{ owner_user_id: string | null }>(
    `SELECT owner_user_id FROM processes WHERE id = $1`,
    [processId]
  );
  const ownerId = rows[0]?.owner_user_id;
  if (!ownerId || ownerId !== userId) {
    throw new AuthError(403, "Sem permissão");
  }
}
