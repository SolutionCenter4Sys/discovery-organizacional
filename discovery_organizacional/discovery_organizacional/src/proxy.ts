import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/db/auth";

/** Keep in sync with AppShell public bypass — proxy is source of truth (D-16). */
export const PUBLIC_PAGE_PREFIXES = ["/login", "/d/"] as const;

export const PUBLIC_API_ROUTES: Array<{
  method: string;
  pattern: RegExp;
}> = [
  { method: "GET", pattern: /^\/api\/health$/ },
  { method: "GET", pattern: /^\/api\/auth\/session$/ },
  { method: "POST", pattern: /^\/api\/auth\/session$/ },
  { method: "DELETE", pattern: /^\/api\/auth\/session$/ },
  { method: "GET", pattern: /^\/api\/campaigns\/by-slug\/[^/]+$/ },
  { method: "POST", pattern: /^\/api\/processes$/ },
  { method: "GET", pattern: /^\/api\/miro\/auth\/callback$/ },
];

export function isPublicApi(method: string, pathname: string): boolean {
  return PUBLIC_API_ROUTES.some(
    (r) => r.method === method && r.pattern.test(pathname)
  );
}

function isPublicPage(pathname: string): boolean {
  return PUBLIC_PAGE_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p)
  );
}

/** Node.js runtime (proxy) — lê SESSION_SECRET em runtime, não no build Docker. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/")) {
    if (isPublicApi(req.method, pathname)) {
      return NextResponse.next();
    }
    if (!getSession(req)) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }
    return NextResponse.next();
  }

  if (isPublicPage(pathname)) {
    return NextResponse.next();
  }

  if (!getSession(req)) {
    const login = new URL("/login", req.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
