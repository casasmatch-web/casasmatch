import type { VercelRequest, VercelResponse } from "@vercel/node";
import { clientIp } from "../server/auth.js";
import { cleanEvent, pushEvent } from "../server/metrics.js";

const hits = new Map<string, { n: number; reset: number }>();

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const origin = req.headers.origin;
  const allowed = !origin || origin === "https://www.casasmatch.store" || origin === "https://casasmatch.store" || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1");
  if (!allowed) return res.status(403).json({ error: "Origen no permitido" });
  const ip = clientIp(req.headers);
  const now = Date.now();
  const row = hits.get(ip);
  if (!row || row.reset < now) hits.set(ip, { n: 1, reset: now + 60_000 });
  else if (row.n >= 40) return res.status(429).json({ error: "Demasiados eventos" });
  else row.n += 1;
  const event = cleanEvent(req.body);
  if (!event) return res.status(400).json({ error: "Evento inválido" });
  const saved = await pushEvent(event);
  return res.status(saved.stored ? 201 : 202).json(saved);
}
