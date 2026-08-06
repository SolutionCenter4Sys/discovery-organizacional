import { createHmac, timingSafeEqual } from "crypto";
import type { NextRequest } from "next/server";
import { isProdDeploy } from "@/lib/app-env";

const SESSION_COOKIE = "sid";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 dias

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET não configurado");
  return s;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("hex");
}

function encode(session: { userId: string; email: string }): string {
  const payload = JSON.stringify(session);
  const encoded = Buffer.from(payload).toString("base64url");
  const sig = sign(encoded);
  return `${encoded}.${sig}`;
}

function decode(token: string): { userId: string; email: string } | null {
  try {
    const dot = token.lastIndexOf(".");
    if (dot === -1) return null;
    const encoded = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    const expectedSig = sign(encoded);
    if (
      !timingSafeEqual(
        Buffer.from(sig, "hex"),
        Buffer.from(expectedSig, "hex")
      )
    ) {
      return null;
    }
    return JSON.parse(Buffer.from(encoded, "base64url").toString()) as {
      userId: string;
      email: string;
    };
  } catch {
    return null;
  }
}

export function makeCookieHeader(
  session: { userId: string; email: string } | null
): string {
  const secure = isProdDeploy() ? "; Secure" : "";
  if (!session) {
    return `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
  }
  const value = encode(session);
  return `${SESSION_COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE}${secure}`;
}

export function getSession(
  req: NextRequest
): { userId: string; email: string } | null {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return decode(token);
}
