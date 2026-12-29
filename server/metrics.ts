export type MetricEvent = {
  name: "visit" | "analysis_start" | "extract_ok" | "extract_fail" | "analysis_done" | "analysis_fail";
  t: number;
  path?: string;
  device?: "mobile" | "desktop";
  ref?: string | null;
  portal?: string | null;
  department?: string | null;
  locality?: string | null;
  kind?: string | null;
  found?: number | null;
  physical?: number | null;
  copies?: number | null;
  sample?: number | null;
  ms?: number | null;
  errors?: number | null;
};

const NAMES = new Set(["visit", "analysis_start", "extract_ok", "extract_fail", "analysis_done", "analysis_fail"]);
const AI_HOSTS = ["chatgpt.com", "chat.openai.com", "perplexity.ai", "gemini.google.com", "copilot.microsoft.com", "claude.ai", "you.com"];

export function cleanEvent(input: unknown): MetricEvent | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  if (!NAMES.has(String(raw.name))) return null;
  const t = Number(raw.t);
  if (!Number.isFinite(t) || Math.abs(Date.now() - t) > 48 * 60 * 60 * 1000) return null;
  const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : null);
  const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.round(value)) : null);
  return {
    name: raw.name as MetricEvent["name"],
    t,
    path: text(raw.path, 80) || "/",
    device: raw.device === "mobile" ? "mobile" : "desktop",
    ref: text(raw.ref, 80),
    portal: text(raw.portal, 40),
    department: text(raw.department, 40),
    locality: text(raw.locality, 60),
    kind: text(raw.kind, 20),
    found: num(raw.found),
    physical: num(raw.physical),
    copies: num(raw.copies),
    sample: num(raw.sample),
    ms: num(raw.ms),
    errors: num(raw.errors),
  };
}

function dayKey(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

function since(days: number): number {
  return Date.now() - days * 24 * 60 * 60 * 1000;
}

export function summarize(events: MetricEvent[], days: number) {
  const windowEvents = events.filter((event) => event.t >= since(days));
  const count = (name: MetricEvent["name"], from = windowEvents) => from.filter((event) => event.name === name).length;
  const tally = (values: Array<string | null | undefined>) => {
    const map = new Map<string, number>();
    for (const value of values) {
      if (!value) continue;
      map.set(value, (map.get(value) || 0) + 1);
    }
    return [...map.entries()].map(([label, total]) => ({ label, total })).sort((a, b) => b.total - a.total).slice(0, 12);
  };
  const started = count("analysis_start");
  const done = count("analysis_done");
  const dailyMap = new Map<string, { visits: number; analyses: number }>();
  for (const event of windowEvents) {
    const key = dayKey(event.t);
    const row = dailyMap.get(key) || { visits: 0, analyses: 0 };
    if (event.name === "visit") row.visits += 1;
    if (event.name === "analysis_done") row.analyses += 1;
    dailyMap.set(key, row);
  }
  const portals = new Map<string, { queries: number; found: number; errors: number }>();
  for (const event of windowEvents.filter((item) => item.name === "analysis_done" || item.name === "extract_fail" || item.name === "analysis_fail")) {
    const portal = event.portal || "Sin portal";
    const row = portals.get(portal) || { queries: 0, found: 0, errors: 0 };
    row.queries += 1;
    row.found += event.found || 0;
    row.errors += event.name === "analysis_done" ? event.errors || 0 : 1;
    portals.set(portal, row);
  }
  return {
    days,
    visitors: {
      today: count("visit", events.filter((event) => event.t >= since(1))),
      d7: count("visit", events.filter((event) => event.t >= since(7))),
      d30: count("visit", events.filter((event) => event.t >= since(30))),
    },
    analyses: {
      started,
      done,
      failed: count("extract_fail") + count("analysis_fail"),
      completion: started ? Math.round((done / started) * 100) : null,
    },
    pages: tally(windowEvents.filter((event) => event.name === "visit").map((event) => event.path)),
    sources: tally(windowEvents.map((event) => event.ref)),
    devices: {
      mobile: windowEvents.filter((event) => event.name === "visit" && event.device === "mobile").length,
      desktop: windowEvents.filter((event) => event.name === "visit" && event.device === "desktop").length,
    },
    portals: [...portals.entries()].map(([portal, row]) => ({ portal, ...row })),
    places: tally(windowEvents.filter((event) => event.name === "analysis_done").map((event) => [event.department, event.locality].filter(Boolean).join(" · "))),
    kinds: tally(windowEvents.filter((event) => event.name === "analysis_done").map((event) => event.kind)),
    physical: windowEvents.filter((event) => event.name === "analysis_done").reduce((sum, event) => sum + (event.physical || 0), 0),
    samples: windowEvents.filter((event) => event.name === "analysis_done").reduce((sum, event) => sum + (event.sample || 0), 0),
    copies: windowEvents.filter((event) => event.name === "analysis_done").reduce((sum, event) => sum + (event.copies || 0), 0),
    daily: [...dailyMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([day, row]) => ({ day, ...row })),
    ai: tally(windowEvents.map((event) => event.ref).filter((host): host is string => Boolean(host && AI_HOSTS.some((name) => host === name || host.endsWith(`.${name}`))))),
    incidents: windowEvents.filter((event) => event.name === "extract_fail" || event.name === "analysis_fail").slice(-20).reverse(),
  };
}

export async function pushEvent(event: MetricEvent): Promise<{ stored: boolean; reason?: string }> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return { stored: false, reason: "Falta la base Upstash. El evento no se guardó." };
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify([["LPUSH", "cm:events", JSON.stringify(event)], ["LTRIM", "cm:events", 0, 4999]]),
  });
  if (!response.ok) return { stored: false, reason: `Upstash respondió ${response.status}.` };
  return { stored: true };
}

export async function readEvents(): Promise<{ events: MetricEvent[]; storage: boolean; reason?: string }> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return { events: [], storage: false, reason: "La base no está conectada. No hay histórico para mostrar." };
  const response = await fetch(`${url.replace(/\/$/, "")}/lrange/cm:events/0/4999`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return { events: [], storage: false, reason: `No se pudo leer Upstash (${response.status}).` };
  const payload = await response.json() as { result?: string[] };
  const events = (payload.result || []).flatMap((item) => {
    try {
      const event = cleanEvent(JSON.parse(item));
      return event ? [event] : [];
    } catch {
      return [];
    }
  });
  return { events, storage: true };
}
