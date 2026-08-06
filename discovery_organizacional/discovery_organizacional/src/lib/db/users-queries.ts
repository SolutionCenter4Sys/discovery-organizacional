import { pool } from "./pool";
import {
  hashPassword,
  verifyPassword,
  SALT_ROUNDS,
} from "../auth/password-hash";

export { hashPassword, verifyPassword, SALT_ROUNDS };

export type UserRole = "admin" | "analista" | "respondente";

export interface User {
  id: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const { rows } = await pool.query<User>(
    `SELECT * FROM users WHERE email = $1`,
    [email.toLowerCase()]
  );
  return rows[0] ?? null;
}

export async function getUserById(id: string): Promise<User | null> {
  const { rows } = await pool.query<User>(
    `SELECT * FROM users WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function countUsers(): Promise<number> {
  const { rows } = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM users`
  );
  return parseInt(rows[0]?.count ?? "0", 10);
}

export async function createUser(input: {
  email: string;
  passwordHash: string;
  role: UserRole;
}): Promise<User> {
  const { rows } = await pool.query<User>(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [input.email.toLowerCase(), input.passwordHash, input.role]
  );
  return rows[0];
}

export async function updateUserRole(
  id: string,
  role: UserRole
): Promise<User | null> {
  const { rows } = await pool.query<User>(
    `UPDATE users SET role = $2 WHERE id = $1 RETURNING *`,
    [id, role]
  );
  return rows[0] ?? null;
}

export interface UserListItem {
  id: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export async function listUsers(): Promise<UserListItem[]> {
  const { rows } = await pool.query<UserListItem>(
    `SELECT id, email, role, created_at FROM users ORDER BY created_at ASC`
  );
  return rows;
}

export async function linkProcessOwner(
  processId: string,
  userId: string
): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE processes SET owner_user_id = $2 WHERE id = $1`,
    [processId, userId]
  );
  return (rowCount ?? 0) > 0;
}
