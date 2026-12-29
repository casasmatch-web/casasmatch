import { agenciesInZone, matchAdvertiser } from "./directory.ts";
import type { Classified, Coverage, Listing } from "./market.ts";

export type DiscardedReason = { reason: string; count: number };

export type PortalCoverage = {
  portal: string;
  locations: string[];
  announced: { location: string; total: number }[];
  pagesConsulted: number;
  pagesAnnounced: number | null;
  found: number;
  uniqueUrls: number;
  opened: number;
  incomplete: number;
  discarded: DiscardedReason[];
  advertisers: number;
  errors: string[];
  pending: string[];
  consultedAt: string | null;
};

export type CoverageLevel = "limitada" | "parcial" | "amplia";

export type MarketReport = {
  portals: PortalCoverage[];
  found: number;
  opened: number;
  unique: number;
  classified: number;
  usedInValuation: number;
  urls: number;
  subjectCopies: number;
  folded: number;
  reviewMatches: number;
  advertisers: number;
  verified: number;
  pendingAdvertisers: number;
  level: CoverageLevel;
  levelWhy: string;
  fresh: number | null;
  missing: number | null;
};

const INTEGRATED = ["InfoCasas", "Casas y Más", "Gallito", "Casasweb"];

function fold(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function incomplete(item: Listing): boolean {
  return item.price == null || item.price < 8000 || item.area == null || item.area < 15;
}

export function coverageLevel(portals: PortalCoverage[]): { level: CoverageLevel; why: string } {
  const live = portals.filter((item) => INTEGRATED.includes(item.portal));
  const working = live.filter((item) => item.pagesConsulted > 0 && item.found > 0);
  const info = live.find((item) => item.portal === "InfoCasas");
  const infoCut = Boolean(info && info.pending.some((line) => /sin consultar|tope/i.test(line)));
  if (!info || info.pagesConsulted === 0 || working.length <= 1) {
    return {
      level: "limitada",
      why: "Cobertura limitada: respondió un solo portal, o InfoCasas no llegó a leer una página. No es un juicio sobre el precio.",
    };
  }
  if (working.length >= 3 && !infoCut && info.errors.length === 0) {
    return {
      level: "amplia",
      why: "Cobertura amplia: al menos tres portales devolvieron avisos y las páginas anunciadas de InfoCasas se leyeron. No significa que la tasación sea más precisa.",
    };
  }
  return {
    level: "parcial",
    why: infoCut
      ? "Cobertura parcial: hay avisos de más de un portal, pero InfoCasas anuncia páginas que esta búsqueda no llegó a leer."
      : "Cobertura parcial: hay más de un portal con avisos, pero no se cumplió la condición de tres portales con las páginas de InfoCasas completas.",
  };
}

export function marketReport(input: {
  subject: Listing;
  listings: Listing[];
  items: Classified[];
  coverage: Coverage[];
  sampleSize: number;
  previousUrls?: string[] | null;
  copies?: Listing[];
}): MarketReport {
  const groups = new Map<string, Coverage[]>();
  for (const row of input.coverage) {
    if (row.portal === "Mercado Libre" && row.pagesConsulted === 0) continue;
    const list = groups.get(row.portal) || [];
    list.push(row);
    groups.set(row.portal, list);
  }
  const portals: PortalCoverage[] = [...groups.entries()].map(([portal, rows]) => {
    const owned = input.listings.filter((item) => item.source === portal);
    const classified = input.items.filter((item) => item.source === portal && item.group === 4);
    const reasons = new Map<string, number>();
    for (const item of classified) reasons.set(item.reason, (reasons.get(item.reason) || 0) + 1);
    const names = new Set(owned.map((item) => fold(item.advertiserName || "")).filter((name) => name.length > 2));
    return {
      portal,
      locations: rows.map((row) => row.location),
      announced: rows.filter((row) => row.announced != null).map((row) => ({ location: row.location, total: row.announced as number })),
      pagesConsulted: rows.reduce((sum, row) => sum + row.pagesConsulted, 0),
      pagesAnnounced: rows.length === 1 ? rows[0].pagesAnnounced : null,
      found: rows.reduce((sum, row) => sum + row.found, 0),
      uniqueUrls: new Set(owned.map((item) => item.url.split("?")[0])).size,
      opened: rows.reduce((sum, row) => sum + row.opened, 0),
      incomplete: owned.filter(incomplete).length,
      discarded: [...reasons.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
      advertisers: names.size,
      errors: rows.flatMap((row) => row.errors),
      pending: rows.map((row) => row.pending).filter((item): item is string => Boolean(item)),
      consultedAt: rows.map((row) => row.consultedAt).find((item) => item) || null,
    };
  });
  const names = new Map<string, { pending: boolean }>();
  for (const item of input.listings) {
    const name = item.advertiserName?.trim();
    if (!name) continue;
    const key = fold(name);
    if (!names.has(key)) names.set(key, { pending: matchAdvertiser(name).pending });
  }
  const zone = agenciesInZone(input.subject.department, input.subject.neighborhood);
  const current = [...new Set(input.listings.map((item) => item.url.split("?")[0]))];
  const previous = input.previousUrls;
  let fresh: number | null = null;
  let missing: number | null = null;
  if (previous) {
    const before = new Set(previous);
    const now = new Set(current);
    fresh = current.filter((url) => !before.has(url)).length;
    missing = previous.filter((url) => !now.has(url)).length;
  }
  const level = coverageLevel(portals);
  return {
    portals,
    found: portals.reduce((sum, item) => sum + item.found, 0),
    opened: portals.reduce((sum, item) => sum + item.opened, 0),
    unique: input.items.length,
    classified: input.items.filter((item) => item.group !== 4).length,
    usedInValuation: input.sampleSize,
    urls: new Set(input.listings.map((item) => item.url.split("?")[0])).size,
    subjectCopies: input.copies?.length || 0,
    folded: input.items.reduce((sum, item) => sum + (item.alsoOn?.length || 0), 0) + (input.copies?.length || 0),
    reviewMatches: input.items.filter((item) => item.reviewMatch).length,
    advertisers: names.size,
    verified: zone.here.length,
    pendingAdvertisers: [...names.values()].filter((item) => item.pending).length,
    level: level.level,
    levelWhy: level.why,
    fresh,
    missing,
  };
}

const SNAP_KEY = "casasmatch.coverageSnapshots";

export function zoneKey(subject: Listing): string {
  return [subject.propertyType || "", subject.department || "", subject.neighborhood || ""].join("|");
}

export function readSnapshot(key: string): string[] | null {
  try {
    const all = JSON.parse(localStorage.getItem(SNAP_KEY) || "{}") as Record<string, string[]>;
    return Array.isArray(all[key]) ? all[key] : null;
  } catch {
    return null;
  }
}

export function writeSnapshot(key: string, urls: string[]) {
  try {
    const all = JSON.parse(localStorage.getItem(SNAP_KEY) || "{}") as Record<string, string[]>;
    all[key] = urls.slice(0, 400);
    const entries = Object.entries(all).slice(-12);
    localStorage.setItem(SNAP_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* el navegador puede bloquear el almacenamiento; la búsqueda no depende de esto */
  }
}
