import type { VercelRequest, VercelResponse } from "@vercel/node";
import { clientIp, cookiePair, loginAllowed, loginFailed, loginSucceeded, readCookie, readSession, sameText, signSession, verifyPassword } from "../server/auth.js";
import { readEvents, summarize } from "../server/metrics.js";

function configured() {
  return Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD_HASH && process.env.ADMIN_SESSION_SECRET);
}

function sessionOf(req: VercelRequest) {
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  const token = readCookie(req.headers.cookie, "cm_session");
  const session = readSession(token, secret);
  if (!session || !sameText(session.email, (process.env.ADMIN_EMAIL || "").trim().toLowerCase())) return null;
  return session;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (!configured()) {
    return res.status(503).json({
      configured: false,
      storage: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
      ga4: Boolean(process.env.VITE_GA_MEASUREMENT_ID),
    });
  }
  const action = String(req.query.action || "");
  if (req.method === "POST" && action === "login") {
    const ip = clientIp(req.headers);
    if (!(await loginAllowed(ip))) return res.status(429).json({ error: "Demasiados intentos. Esperá 15 minutos." });
    let body: { email?: string; password?: string } = {};
    try {
      body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    } catch {
      return res.status(400).json({ error: "No se pudo leer el formulario." });
    }
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const emailOk = sameText(email, (process.env.ADMIN_EMAIL || "").trim().toLowerCase());
    const passwordOk = verifyPassword(password, process.env.ADMIN_PASSWORD_HASH || "");
    if (!emailOk || !passwordOk) {
      await loginFailed(ip);
      return res.status(401).json({ error: "Correo o contraseña incorrectos." });
    }
    await loginSucceeded(ip);
    const signed = signSession(email, process.env.ADMIN_SESSION_SECRET || "");
    res.setHeader("Set-Cookie", [
      cookiePair("cm_session", signed.token, 12 * 60 * 60, true),
      cookiePair("cm_csrf", signed.csrf, 12 * 60 * 60, false),
    ]);
    return res.status(200).json({ ok: true });
  }
  const session = sessionOf(req);
  if (!session) return res.status(401).json({ error: "Tenés que entrar." });
  if (req.method === "POST" && action === "logout") {
    const csrf = String(req.headers["x-csrf"] || "");
    if (!sameText(csrf, session.csrf)) return res.status(403).json({ error: "La sesión no coincide." });
    res.setHeader("Set-Cookie", [cookiePair("cm_session", "", 0, true), cookiePair("cm_csrf", "", 0, false)]);
    return res.status(200).json({ ok: true });
  }
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const days = [1, 7, 30].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const stored = await readEvents();
  const report = summarize(stored.events, days);
  if (action === "export") {
    const lines = ["fecha,evento,portal,departamento,localidad,tipo,inmobiliaria,filas,fisicas,copias,muestra,errores,ms,dispositivo,referencia,pagina"];
    for (const event of stored.events.filter((item) => item.t >= Date.now() - days * 86400000)) {
      lines.push([new Date(event.t).toISOString(), event.name, event.portal, event.department, event.locality, event.kind, event.advertiser, event.found, event.physical, event.copies, event.sample, event.errors, event.ms, event.device, event.ref, event.path].map((value) => {
        const text = String(value ?? "").replace(/"/g, "");
        return `"${/^[=+\-@]/.test(text) ? `'${text}` : text}"`;
      }).join(","));
    }
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    return res.status(200).send(lines.join("\n"));
  }
  return res.status(200).json({
    configured: true,
    storage: stored.storage,
    storageReason: stored.reason || null,
    ga4: Boolean(process.env.VITE_GA_MEASUREMENT_ID),
    searchConsole: null,
    report,
  });
}
