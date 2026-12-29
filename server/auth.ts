import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_TRIES = 8;
const attempts = new Map<string, { n: number; reset: number }>();

export function clientIp(headers: Record<string, string | string[] | undefined>): string {
  const forwarded = headers["x-forwarded-for"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (raw || "").split(",")[0]?.trim() || "unknown";
}

export function loginAllowed(ip: string): boolean {
  const now = Date.now();
  const row = attempts.get(ip);
  if (!row || row.reset < now) return true;
  return row.n < MAX_TRIES;
}

export function loginFailed(ip: string) {
  const now = Date.now();
  const row = attempts.get(ip);
  if (!row || row.reset < now) attempts.set(ip, { n: 1, reset: now + WINDOW_MS });
  else row.n += 1;
}

export function loginSucceeded(ip: string) {
  attempts.delete(ip);
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (![16384, 32768].includes(n) || r !== 8 || p !== 1) return false;
  const salt = parts[4] || "";
  const expected = Buffer.from(parts[5] || "", "base64url");
  if (!salt || expected.length !== 32) return false;
  const got = scryptSync(password, salt, 32, { N: n, r, p });
  return timingSafeEqual(got, expected);
}

export function sameText(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

export function signSession(email: string, secret: string): { token: string; csrf: string } {
  const csrf = randomBytes(18).toString("base64url");
  const body = Buffer.from(JSON.stringify({ email, csrf, exp: Date.now() + 12 * 60 * 60 * 1000 })).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return { token: `${body}.${sig}`, csrf };
}

export function readSession(token: string | undefined, secret: string): { email: string; csrf: string } | null {
  if (!token || !secret) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { email?: string; csrf?: string; exp?: number };
    if (!parsed.email || !parsed.csrf || !parsed.exp || parsed.exp < Date.now()) return null;
    return { email: parsed.email, csrf: parsed.csrf };
  } catch {
    return null;
  }
}

export function cookiePair(name: string, value: string, maxAge: number, httpOnly: boolean): string {
  const secure = process.env.VERCEL ? "; Secure" : "";
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Strict${httpOnly ? "; HttpOnly" : ""}${secure}`;
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  const found = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : undefined;
}
