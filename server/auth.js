import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
const WINDOW_MS = 15 * 60 * 1e3;
const MAX_TRIES = 8;
const attempts = /* @__PURE__ */ new Map();
function clientIp(headers) {
  const forwarded = headers["x-forwarded-for"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (raw || "").split(",")[0]?.trim() || "unknown";
}
function loginAllowed(ip) {
  const now = Date.now();
  const row = attempts.get(ip);
  if (!row || row.reset < now)
    return true;
  return row.n < MAX_TRIES;
}
function loginFailed(ip) {
  const now = Date.now();
  const row = attempts.get(ip);
  if (!row || row.reset < now)
    attempts.set(ip, { n: 1, reset: now + WINDOW_MS });
  else
    row.n += 1;
}
function loginSucceeded(ip) {
  attempts.delete(ip);
}
function verifyPassword(password, stored) {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt")
    return false;
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (![16384, 32768].includes(n) || r !== 8 || p !== 1)
    return false;
  const salt = parts[4] || "";
  const expected = Buffer.from(parts[5] || "", "base64url");
  if (!salt || expected.length !== 32)
    return false;
  const got = scryptSync(password, salt, 32, { N: n, r, p });
  return timingSafeEqual(got, expected);
}
function sameText(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length || a.length === 0)
    return false;
  return timingSafeEqual(a, b);
}
function signSession(email, secret) {
  const csrf = randomBytes(18).toString("base64url");
  const body = Buffer.from(JSON.stringify({ email, csrf, exp: Date.now() + 12 * 60 * 60 * 1e3 })).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return { token: `${body}.${sig}`, csrf };
}
function readSession(token, secret) {
  if (!token || !secret)
    return null;
  const [body, sig] = token.split(".");
  if (!body || !sig)
    return null;
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b))
    return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!parsed.email || !parsed.csrf || !parsed.exp || parsed.exp < Date.now())
      return null;
    return { email: parsed.email, csrf: parsed.csrf };
  } catch {
    return null;
  }
}
function cookiePair(name, value, maxAge, httpOnly) {
  const secure = process.env.VERCEL ? "; Secure" : "";
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Strict${httpOnly ? "; HttpOnly" : ""}${secure}`;
}
function readCookie(header, name) {
  if (!header)
    return void 0;
  const found = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : void 0;
}
export {
  clientIp,
  cookiePair,
  loginAllowed,
  loginFailed,
  loginSucceeded,
  readCookie,
  readSession,
  sameText,
  signSession,
  verifyPassword
};
