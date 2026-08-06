import type { NextRequest } from "next/server";
import { getUserById, type UserRole } from "./users-queries";
import { getSession } from "./auth";

export type Role = UserRole;

export class AuthError extends Error {
  constructor(
    public status: 401 | 403,
    message: string
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export interface AuthContext {
  userId: string;
  email: string;
  role: Role;
}

export async function requireAuth(
  req: NextRequest,
  opts?: { roles?: Role[] }
): Promise<AuthContext> {
  const session = getSession(req);
  if (!session) {
    throw new AuthError(401, "Não autenticado");
  }

  const user = await getUserById(session.userId);
  if (!user) {
    throw new AuthError(401, "Não autenticado");
  }

  if (opts?.roles && !opts.roles.includes(user.role)) {
    throw new AuthError(403, "Sem permissão");
  }

  return { userId: user.id, email: user.email, role: user.role };
}

export const requireSession = requireAuth;
