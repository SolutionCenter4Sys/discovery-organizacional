import { NextRequest, NextResponse } from "next/server";
import { makeCookieHeader, getSession } from "@/lib/db/auth";
import {
  isEmailDomainAllowed,
  validatePassword,
} from "@/lib/auth/password-policy";
import {
  countUsers,
  createUser,
  findUserByEmail,
  getUserById,
  hashPassword,
  linkProcessOwner,
  verifyPassword,
  type UserRole,
} from "@/lib/db/users-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SessionBody = {
  email?: string;
  password?: string;
  mode?: "signup" | "login";
  next?: string;
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function extractChatProcessId(nextPath?: string): string | null {
  if (!nextPath) return null;
  const match = nextPath.match(/^\/chat\/([0-9a-f-]{36})$/i);
  return match?.[1] ?? null;
}

export async function GET(req: NextRequest) {
  const session = getSession(req);
  if (!session) {
    return NextResponse.json({ session: null });
  }
  const user = await getUserById(session.userId);
  if (!user) {
    return NextResponse.json({ session: null });
  }
  return NextResponse.json({
    session: { userId: user.id, email: user.email, role: user.role },
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as SessionBody | null;
  const emailRaw = body?.email;
  const password = body?.password;
  const mode = body?.mode ?? "login";
  const nextPath =
    body?.next ??
    req.nextUrl.searchParams.get("next") ??
    undefined;

  if (!emailRaw || !emailRaw.includes("@")) {
    return NextResponse.json(
      { error: "Informe um e-mail válido." },
      { status: 400 }
    );
  }

  const email = normalizeEmail(emailRaw);

  if (!isEmailDomainAllowed(email)) {
    return NextResponse.json(
      { error: "Domínio de e-mail não permitido." },
      { status: 400 }
    );
  }

  if (!password) {
    return NextResponse.json(
      { error: "Informe a senha." },
      { status: 400 }
    );
  }

  if (mode === "signup") {
    const passwordError = validatePassword(password);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: "E-mail já cadastrado." },
        { status: 409 }
      );
    }

    const userCount = await countUsers();
    const role: UserRole = userCount === 0 ? "admin" : "respondente";
    const passwordHash = await hashPassword(password);
    const user = await createUser({ email, passwordHash, role });

    const session = { userId: user.id, email: user.email };
    const processId = extractChatProcessId(nextPath);
    if (processId) {
      await linkProcessOwner(processId, user.id);
    }

    const res = NextResponse.json({ session });
    res.headers.set("Set-Cookie", makeCookieHeader(session));
    return res;
  }

  const user = await findUserByEmail(email);
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.json(
      { error: "E-mail ou senha inválidos." },
      { status: 401 }
    );
  }

  const session = { userId: user.id, email: user.email };
  const processId = extractChatProcessId(nextPath);
  if (processId) {
    await linkProcessOwner(processId, user.id);
  }

  const res = NextResponse.json({ session });
  res.headers.set("Set-Cookie", makeCookieHeader(session));
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", makeCookieHeader(null));
  return res;
}
