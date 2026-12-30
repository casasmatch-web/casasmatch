import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
const WINDOW_MS = 15 * 60 * 1e3;
const MAX_TRIES = 8;
const attempts = /* @__PURE__ */ new Map();
function clientIp(headers) {
  const real = headers["x-real-ip"] || headers["x-vercel-forwarded-for"];
  const raw = Array.isArray(real) ? real[0] : real;
  if (raw && String(raw).trim()) return String(raw).split(",")[0].trim();
  const forwarded = headers["x-forwarded-for"];
  const chain = (Array.isArray(forwarded) ? forwarded[0] : forwarded || "").split(",").map((part) => part.trim()).filter(Boolean);
  return chain[chain.length - 1] || "unknown";
}
function safeIp(ip) {
  return ip.replace(/[^a-zA-Z0-9:.]/g, "").slice(0, 64) || "unknown";
}
async function redisCommand(command) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  const response = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify([command])
  });
  if (!response.ok) return null;
  const payload = await response.json();
  const row = Array.isArray(payload) ? payload[0] : payload.result?.[0];
  return row?.result ?? row ?? null;
}
async function loginAllowed(ip) {
  const now = Date.now();
  const row = attempts.get(ip);
  if (row && row.reset >= now && row.n >= MAX_TRIES) return false;
  const count = Number(await redisCommand(["GET", `cm:login:${safeIp(ip)}`]));
  return !Number.isFinite(count) || count < MAX_TRIES;
}
async function loginFailed(ip) {
  const now = Date.now();
  const row = attempts.get(ip);
  if (!row || row.reset < now) attempts.set(ip, { n: 1, reset: now + WINDOW_MS });
  else row.n += 1;
  const key = `cm:login:${safeIp(ip)}`;
  await redisCommand(["INCR", key]);
  await redisCommand(["EXPIRE", key, "900"]);
}
async function loginSucceeded(ip) {
  attempts.delete(ip);
  await redisCommand(["DEL", `cm:login:${safeIp(ip)}`]);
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
