/**
 * Thin auth client — chama /api/auth/session.
 * Mantém exatamente as mesmas assinaturas públicas de antes.
 */

type Session = {
  userId: string;
  email: string;
  role?: "admin" | "analista" | "respondente";
} | null;

type Listener = (event: string, session: Session) => void;
const listeners = new Set<Listener>();

function emit(event: string, session: Session) {
  listeners.forEach((cb) => {
    try {
      cb(event, session);
    } catch {
      // silencioso
    }
  });
}

async function authRequest(
  body: { email: string; password: string; mode: "login" | "signup"; next?: string }
) {
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errBody = (await res.json()) as { error?: string };
    throw new Error(errBody.error ?? "Erro na autenticação");
  }
  const { session } = (await res.json()) as { session: Session };
  emit("SIGNED_IN", session);
  return { user: session ? { id: session.userId, email: session.email } : null, session };
}

export async function signIn(email: string, password: string, next?: string) {
  if (!email || !email.includes("@")) {
    throw new Error("Informe um e-mail válido.");
  }
  if (!password) {
    throw new Error("Informe a senha.");
  }
  return authRequest({ email, password, mode: "login", next });
}

export async function signUp(email: string, password: string, next?: string) {
  if (!email || !email.includes("@")) {
    throw new Error("Informe um e-mail válido.");
  }
  if (!password) {
    throw new Error("Informe a senha.");
  }
  return authRequest({ email, password, mode: "signup", next });
}

export async function signOut() {
  await fetch("/api/auth/session", {
    method: "DELETE",
    credentials: "include",
  });
  emit("SIGNED_OUT", null);
}

export async function getSession(): Promise<Session> {
  const res = await fetch("/api/auth/session", { credentials: "include" });
  if (!res.ok) return null;
  const { session } = (await res.json()) as { session: Session };
  return session;
}

export async function getUser() {
  const session = await getSession();
  if (!session) return null;
  return { id: session.userId, email: session.email };
}

export function onAuthStateChange(
  callback: (event: string, session: unknown) => void
) {
  const listener: Listener = (event, session) => callback(event, session);
  listeners.add(listener);
  return {
    data: {
      subscription: {
        unsubscribe: () => {
          listeners.delete(listener);
        },
      },
    },
  };
}
