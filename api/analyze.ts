import type { VercelRequest, VercelResponse } from "@vercel/node";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const ALLOWED = new Set([
  "www.infocasas.com.uy",
  "infocasas.com.uy",
  "www.gallito.com.uy",
  "gallito.com.uy",
  "www.casasweb.com",
  "casasweb.com",
]);
const MAX_BYTES = 1_800_000;
const TIMEOUT_MS = 7_000;

function ipv4Blocked(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = parts as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51) return true;
  if (a === 203 && b === 113) return true;
  if (a >= 224) return true;
  return false;
}

function ipBlocked(ip: string): boolean {
  if (isIP(ip) === 4) return ipv4Blocked(ip);
  if (isIP(ip) === 6) {
    const lower = ip.toLowerCase();
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return ipv4Blocked(mapped[1]);
    if (lower === "::" || lower === "::1") return true;
    if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80") || lower.startsWith("ff")) return true;
    return false;
  }
  return true;
}

function parseHttps(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("La URL no es válida.");
  }
  if (url.protocol !== "https:") throw new Error("Solo se aceptan links HTTPS.");
  if (url.username || url.password) throw new Error("La URL no puede incluir credenciales.");
  if (!ALLOWED.has(url.hostname.toLowerCase())) {
    throw new Error("Por ahora se pueden analizar publicaciones de InfoCasas, Gallito y Casasweb.");
  }
  return url;
}

function assertListing(raw: string): URL {
  const url = parseHttps(raw);
  const path = url.pathname;
  const host = url.hostname.toLowerCase();
  if (host.endsWith("infocasas.com.uy") && !/\/\d+$/.test(path.replace(/\/$/, ""))) {
    throw new Error("Pegá el link de una publicación, no de un listado.");
  }
  if (host.endsWith("gallito.com.uy") && !/inmuebles-\d+/.test(path)) {
    throw new Error("Pegá el link de una publicación de Gallito, no de un listado.");
  }
  if (host.endsWith("casasweb.com") && !/cw\d+/i.test(path)) {
    throw new Error("Pegá el link de una publicación de Casasweb, no de un listado.");
  }
  return url;
}

async function assertPublic(hostname: string) {
  const records = await lookup(hostname, { all: true, verbatim: true });
  if (!records.length || records.some((record) => ipBlocked(record.address))) {
    throw new Error("Destino de red no permitido.");
  }
}

async function readHtml(url: URL): Promise<{ html: string | null; location: string | null }> {
  await assertPublic(url.hostname);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, {
      redirect: "manual",
      signal: controller.signal,
      headers: {
        "User-Agent": "CasasMatch/1.0 (+https://casasmatch.store)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
  } catch {
    throw new Error("No se pudo conectar con el sitio. Probá de nuevo.");
  } finally {
    clearTimeout(timer);
  }
  if (response.status >= 300 && response.status < 400) {
    return { html: null, location: response.headers.get("location") };
  }
  if (!response.ok) throw new Error(`El sitio respondió ${response.status}.`);
  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/html") && !type.includes("application/xhtml")) {
    throw new Error("La respuesta no es una página HTML.");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Respuesta vacía.");
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new Error("La página es demasiado grande.");
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { html: new TextDecoder().decode(merged), location: null };
}

async function follow(start: URL): Promise<string> {
  let current = start;
  for (let hop = 0; hop < 4; hop += 1) {
    const result = await readHtml(current);
    if (result.html != null) return result.html;
    if (!result.location) throw new Error("Redirección inválida.");
    current = parseHttps(new URL(result.location, current).toString());
  }
  throw new Error("Demasiadas redirecciones.");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function firstName(value: unknown): string | null {
  if (Array.isArray(value) && value[0]) {
    const rec = asRecord(value[0]);
    return str(rec?.name) ?? str(value[0]);
  }
  return str(asRecord(value)?.name) ?? str(value);
}

function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function usdPrice(listing: Record<string, unknown>): number | null {
  const direct = num(listing.price_amount_usd);
  if (direct != null && direct > 0) return direct;
  const price = asRecord(listing.price);
  const name = str(asRecord(price?.currency)?.name) ?? "";
  if (/u\$s|usd|dólar|dolar/i.test(name)) {
    const amount = num(price?.amount);
    return amount != null && amount > 0 ? amount : null;
  }
  return null;
}

function imageOf(listing: Record<string, unknown>): string | null {
  const direct = str(listing.img);
  if (direct) return direct;
  if (!Array.isArray(listing.images) || !listing.images[0]) return null;
  if (typeof listing.images[0] === "string") return listing.images[0];
  const rec = asRecord(listing.images[0]);
  return str(rec?.url) ?? str(rec?.src);
}

function extractNext(html: string): Record<string, unknown> | null {
  const match = html.match(/<script\s+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return null;
  try {
    return JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function pagePropsOf(html: string): Record<string, unknown> | null {
  const next = extractNext(html);
  return asRecord(asRecord(next?.props)?.pageProps);
}

function listingFrom(props: Record<string, unknown>): Record<string, unknown> | null {
  const fetched = asRecord(asRecord(props.fetchResult)?.property);
  if (fetched && (str(fetched.title) || num(fetched.price_amount_usd))) return fetched;
  const data = asRecord(props.data);
  if (data && (str(data.title) || num(data.price_amount_usd))) return data;
  return null;
}

function searchRows(props: Record<string, unknown>): { rows: Record<string, unknown>[]; hasMore: boolean; total: number | null } {
  const search = asRecord(asRecord(props.fetchResult)?.searchFast);
  const data = search?.data;
  const rows = Array.isArray(data) ? (data.filter((item) => asRecord(item)) as Record<string, unknown>[]) : [];
  const info = asRecord(search?.paginatorInfo);
  return { rows, hasMore: info?.hasMorePages === true, total: num(info?.total) };
}

function haversine(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function bedroomSlug(bedrooms: number | null): string | null {
  if (bedrooms == null || bedrooms > 6) return null;
  if (bedrooms <= 0) return "monoambiente";
  if (bedrooms === 1) return "1-dormitorio";
  return `${bedrooms}-dormitorios`;
}

type Subject = {
  id: string | null;
  title: string;
  price: number | null;
  area: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  garage: boolean | null;
  lat: number | null;
  lng: number | null;
  neighborhood: string | null;
  department: string | null;
  propertyType: string | null;
  operation: string | null;
  image: string | null;
  address: string | null;
  expenses: number | null;
  expensesCurrency: string | null;
};

function toSubject(listing: Record<string, unknown>): Subject {
  const locations = asRecord(listing.locations);
  const expenses = asRecord(listing.commonExpenses);
  const garage = num(listing.garage);
  const typeName =
    firstName(listing.property_type) ??
    (num(listing.typeID) === 1 ? "Casa" : num(listing.typeID) === 2 ? "Apartamento" : null);
  return {
    id: listing.id != null ? String(listing.id) : null,
    title: str(listing.title) ?? "Propiedad",
    price: usdPrice(listing),
    area: num(listing.m2) ?? num(listing.m2Built) ?? num(listing.m2apto),
    bedrooms: num(listing.bedrooms),
    bathrooms: num(listing.bathrooms),
    garage: garage == null ? null : garage > 0,
    lat: num(listing.latitude),
    lng: num(listing.longitude),
    neighborhood: firstName(locations?.neighbourhood) ?? firstName(locations?.neighborhood),
    department: firstName(locations?.state),
    propertyType: typeName,
    operation: firstName(listing.operation_type) ?? str(listing.operation_type),
    image: imageOf(listing),
    address: listing.showAddress === false ? null : str(listing.address),
    expenses: num(expenses?.amount),
    expensesCurrency: str(asRecord(expenses?.currency)?.name),
  };
}

function searchRoots(subject: Subject): string[] {
  if (subject.operation && /alquiler/i.test(subject.operation)) return [];
  const dept = slugify(subject.department || "");
  if (!dept) return [];
  const kind = subject.propertyType && /\bcasa\b/i.test(subject.propertyType) ? "casas" : "apartamentos";
  const hood = subject.neighborhood ? `/${slugify(subject.neighborhood)}` : "";
  const base = `https://www.infocasas.com.uy/venta/${kind}/${dept}${hood}`;
  const bed = bedroomSlug(subject.bedrooms);
  return bed ? [`${base}/${bed}`, base] : [base];
}

function score(subject: Subject, rows: Record<string, unknown>[]) {
  const discarded = { price: 0, area: 0, distance: 0, self: 0, incomplete: 0 };
  const kept: Array<Record<string, unknown>> = [];
  for (const row of rows) {
    const id = row.id != null ? String(row.id) : "";
    if (subject.id && id === subject.id) {
      discarded.self += 1;
      continue;
    }
    const price = usdPrice(row);
    const area = num(row.m2) ?? num(row.m2Built) ?? num(row.m2apto);
    const link = str(row.link);
    if (!price || price < 10000 || !area || area < 15 || !link) {
      discarded.incomplete += 1;
      continue;
    }
    const lat = num(row.latitude);
    const lng = num(row.longitude);
    let distanceKm: number | null = null;
    if (subject.lat != null && subject.lng != null && lat != null && lng != null) {
      distanceKm = haversine(subject.lat, subject.lng, lat, lng);
      if (distanceKm > 3) {
        discarded.distance += 1;
        continue;
      }
    }
    if (subject.price) {
      const ratio = price / subject.price;
      if (ratio < 0.75 || ratio > 1.25) {
        discarded.price += 1;
        continue;
      }
    }
    if (subject.area) {
      const ratio = area / subject.area;
      if (ratio < 0.65 || ratio > 1.4) {
        discarded.area += 1;
        continue;
      }
    }
    const beds = num(row.bedrooms);
    let similarity = 48;
    if (distanceKm != null) similarity += distanceKm <= 1 ? 22 : distanceKm <= 2 ? 12 : 4;
    if (subject.price) {
      const ratio = price / subject.price;
      similarity += ratio >= 0.9 && ratio <= 1.1 ? 18 : 8;
    }
    if (subject.bedrooms != null && beds === subject.bedrooms) similarity += 10;
    kept.push({
      title: (str(row.title) ?? "Propiedad").slice(0, 80),
      price,
      area,
      bedrooms: beds,
      pricePerM2: Math.round(price / area),
      similarity: Math.min(98, similarity),
      url: link.startsWith("http") ? link : `https://www.infocasas.com.uy${link.startsWith("/") ? "" : "/"}${link}`,
      image: imageOf(row),
      lat,
      lng,
      distanceKm: distanceKm == null ? null : Math.round(distanceKm * 10) / 10,
      source: str(row.source) ?? "InfoCasas",
    });
  }
  kept.sort((a, b) => Number(b.similarity) - Number(a.similarity));
  return { kept: kept.slice(0, 10), discarded };
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function uniqueComps(items: Array<Record<string, unknown>>) {
  const used: Array<Record<string, unknown>> = [];
  for (const item of items) {
    const clone = used.some((prev) =>
      prev.price === item.price &&
      prev.area === item.area &&
      prev.bedrooms === item.bedrooms &&
      prev.distanceKm === item.distanceKm &&
      prev.source !== item.source);
    if (!clone) used.push(item);
  }
  return used;
}

function pageUrl(root: string, page: number): string {
  if (page === 1) return root;
  const [path, query] = root.split("?");
  const paged = `${path}/pagina${page}`;
  return query ? `${paged}?${query}` : paged;
}

async function loadInto(
  root: string,
  subject: Subject,
  rows: Record<string, unknown>[],
  seen: Set<string>,
  maxPages: number,
) {
  let pages = 0;
  let total: number | null = null;
  for (let page = 1; page <= maxPages; page += 1) {
    let html: string;
    try {
      html = await follow(parseHttps(pageUrl(root, page)));
    } catch (err) {
      if (page === 1) throw err;
      break;
    }
    pages += 1;
    const props = pagePropsOf(html);
    const bundle = props ? searchRows(props) : { rows: [], hasMore: false, total: null };
    if (bundle.total) total = bundle.total;
    for (const row of bundle.rows) {
      const key = row.id != null ? String(row.id) : str(row.link) || "";
      if (!key || seen.has(key)) continue;
      seen.add(key);
      rows.push(row);
    }
    if (!bundle.hasMore || score(subject, rows).kept.length >= 8) break;
  }
  return { pages, total };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const body = typeof req.body === "string" ? safeJson(req.body) : req.body;
  const url = body && typeof body.url === "string" ? body.url.trim() : "";
  if (!url || url.length > 500) return res.status(400).json({ error: "URL requerida" });

  try {
    const html = await follow(assertListing(url));
    const host = new URL(url).hostname.toLowerCase();
    const external = host.includes("gallito") || host.includes("casasweb");
    const sourceName = host.includes("gallito") ? "Gallito" : host.includes("casasweb") ? "Casasweb" : "InfoCasas";
    let subject: Subject;
    if (external) {
      const parsed = subjectFromJsonLd(html, url);
      if (!parsed) return res.status(422).json({ error: "No se pudieron leer los datos de la publicación." });
      subject = {
        id: url,
        title: parsed.title,
        price: parsed.price,
        area: parsed.area,
        bedrooms: parsed.bedrooms,
        bathrooms: parsed.bathrooms,
        garage: null,
        lat: parsed.lat,
        lng: parsed.lng,
        neighborhood: parsed.neighborhood,
        department: parsed.department,
        propertyType: parsed.propertyType,
        operation: parsed.operation,
        image: parsed.image,
        address: null,
        expenses: null,
        expensesCurrency: null,
      };
    } else {
      const props = pagePropsOf(html);
      const raw = props ? listingFrom(props) : null;
      if (!raw) return res.status(422).json({ error: "No se pudieron leer los datos de la publicación." });
      subject = toSubject(raw);
    }

    const limitations = [
      "Mercado Libre pide verificación y no se consulta.",
      "No se abre cada comparable de InfoCasas para comprobar si sigue vigente. Gallito y Casasweb sí se abren, hasta unas pocas fichas.",
    ];
    const fetchHtml = (raw: string) => follow(parseHttps(raw));
    const infoPromise = (async () => {
      const found: Record<string, unknown>[] = [];
      const seen = new Set<string>();
      let pages = 0;
      let usedUrl: string | null = null;
      let totalInZone: number | null = null;
      const roots = searchRoots(subject);
      if (!roots.length) {
        limitations.push(
          subject.operation && /alquiler/i.test(subject.operation)
            ? "Esta versión compara ventas. El aviso es de alquiler."
            : "La ficha no trae departamento, así que no se buscó InfoCasas.",
        );
        return { found, pages, usedUrl, totalInZone };
      }
      const specific = roots[0]!;
      const targets = [`${specific}/baratos`, `${specific}?order=0`, specific];
      for (const target of targets) {
        try {
          const loaded = await loadInto(target, subject, found, seen, target.endsWith("/baratos") ? 2 : 1);
          pages += loaded.pages;
          if (loaded.total) totalInZone = loaded.total;
          usedUrl = target;
          if (score(subject, found).kept.length >= 3) break;
        } catch {
          limitations.push("No se pudo leer una búsqueda de InfoCasas.");
        }
      }
      return { found, pages, usedUrl, totalInZone };
    })();
    const extraPromise = otherPortalRows(subject, fetchHtml);
    const [info, extra] = await Promise.all([infoPromise, extraPromise]);
    const rows = [...info.found, ...extra.rows];
    if (info.totalInZone && info.totalInZone > info.found.length) {
      limitations.push(
        `En InfoCasas hay ${info.totalInZone} avisos de ese tipo. Solo entran los de precio ±25%, metros parecidos y hasta 3 km.`,
      );
    }

    const { kept, discarded } = score(subject, rows);
    const sample = uniqueComps(kept);
    const perM2 = sample.map((item) => Number(item.pricePerM2)).filter((n) => n > 0);
    const mid = median(perM2);
    const enough = sample.length >= 3 && mid != null && subject.area != null;
    const estimated = enough ? Math.round(mid! * subject.area!) : null;
    const vs = estimated && subject.price ? Math.round(((subject.price - estimated) / estimated) * 100) : null;

    return res.status(200).json({
      url,
      title: subject.title,
      price: subject.price,
      area: subject.area,
      bedrooms: subject.bedrooms,
      bathrooms: subject.bathrooms,
      garage: subject.garage,
      pricePerM2: subject.price && subject.area ? Math.round(subject.price / subject.area) : null,
      neighborhood: subject.neighborhood || "Barrio no publicado",
      department: subject.department,
      address: subject.address,
      image: subject.image,
      lat: subject.lat,
      lng: subject.lng,
      source: sourceName,
      propertyType: subject.propertyType,
      operation: subject.operation,
      expenses: subject.expenses,
      expensesCurrency: subject.expensesCurrency,
      comparables: kept,
      discarded,
      received: rows.length,
      portals: [
        { id: "InfoCasas", status: "consultado", note: info.found.length ? "Ficha o listado del barrio." : "Sin avisos en el rango." },
        ...extra.notes,
      ],
      search: {
        url: info.usedUrl,
        pages: info.pages,
        bandLowUsd: subject.price ? Math.round(subject.price * 0.75) : null,
        bandHighUsd: subject.price ? Math.round(subject.price * 1.25) : null,
        totalInZone: info.totalInZone,
      },
      valuation: {
        available: Boolean(enough),
        reason: enough
          ? "Mediana de los avisos con precio parecido (±25%), metros similares y hasta 3 km. No es el promedio de todo el barrio."
          : "Menos de 3 comparables en ese rango. No se estima un valor para no inventar un precio.",
        sampleSize: sample.length,
        estimatedUsd: estimated,
        medianUsdPerM2: mid ? Math.round(mid) : null,
        subjectVsEstimatePct: vs,
        uncertainty: sample.length >= 6 && sample.every((item) => item.distanceKm != null) ? "media" : "alta",
      },
      limitations,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al analizar el link";
    return res.status(422).json({ error: message });
  }
}

function safeJson(raw: string): { url?: string } | null {
  try {
    return JSON.parse(raw) as { url?: string };
  } catch {
    return null;
  }
}

type PortalNote = { id: string; status: "consultado" | "no_integrado"; note: string };

function coord(value: unknown): number | null {
  const n = num(value);
  if (n == null) return null;
  if (Math.abs(n) <= 180) return n;
  const scaled = n / 1_000_000;
  return Math.abs(scaled) <= 180 ? scaled : null;
}

function jsonLdNodes(html: string): Record<string, unknown>[] {
  const nodes: Record<string, unknown>[] = [];
  const re = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(re)) {
    try {
      const data = JSON.parse(match[1]) as unknown;
      const graph = Array.isArray((data as Record<string, unknown>)["@graph"])
        ? ((data as Record<string, unknown>)["@graph"] as unknown[])
        : [data];
      for (const node of graph) {
        const rec = asRecord(node);
        if (rec) nodes.push(rec);
      }
    } catch {
      // ignore broken blocks
    }
  }
  return nodes;
}

function listingNode(nodes: Record<string, unknown>[]): Record<string, unknown> | null {
  return nodes.find((node) => node["@type"] === "RealEstateListing") ?? null;
}

function offerPrice(listing: Record<string, unknown>): { amount: number | null; currency: string | null } {
  const offers = listing.offers;
  const offer = Array.isArray(offers) ? asRecord(offers[0]) : asRecord(offers);
  return { amount: num(offer?.price), currency: str(offer?.priceCurrency) };
}

function publishedArea(listing: Record<string, unknown>, floor: Record<string, unknown> | null): number | null {
  const direct = num(floor?.value);
  if (direct != null && direct >= 15 && direct <= 5000) return direct;
  const text = `${str(listing.name) ?? ""} ${str(listing.description) ?? ""}`;
  const match = text.match(/(\d+(?:,\d+)?)\s*m(?:²|2)/i);
  if (!match) return null;
  const parsed = Number(match[1].replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 15 && parsed <= 5000 ? parsed : null;
}

function jsonLdImage(listing: Record<string, unknown>): string | null {
  const image = listing.image;
  if (typeof image === "string") return image;
  if (Array.isArray(image)) {
    const first = image[0];
    if (typeof first === "string") return first;
    return str(asRecord(first)?.url) ?? str(asRecord(first)?.contentUrl);
  }
  return str(asRecord(image)?.url);
}

function subjectFromJsonLd(html: string, pageUrl: string) {
  const listing = listingNode(jsonLdNodes(html));
  if (!listing) return null;
  const about = asRecord(listing.about);
  const address = asRecord(about?.address);
  const geo = asRecord(about?.geo);
  const floor = asRecord(about?.floorSize);
  const price = offerPrice(listing);
  const typeName =
    str(about?.["@type"]) === "House" || str(about?.["@type"]) === "SingleFamilyResidence"
      ? "Casa"
      : /casa/i.test(str(listing.name) || "") && !/apart/i.test(str(listing.name) || "")
        ? "Casa"
        : "Apartamento";
  const operation = /alquiler/i.test(pageUrl) ? "Alquiler" : "Venta";
  return {
    title: str(listing.name) ?? "Propiedad",
    price: price.currency === "UYU" ? null : price.amount,
    area: publishedArea(listing, floor),
    bedrooms: num(about?.numberOfBedrooms),
    bathrooms: num(about?.numberOfBathroomsTotal),
    lat: coord(geo?.latitude),
    lng: coord(geo?.longitude),
    neighborhood: str(address?.addressLocality),
    department: str(address?.addressRegion),
    propertyType: typeName,
    operation,
    image: jsonLdImage(listing),
    description: str(listing.description)?.slice(0, 400) ?? null,
  };
}

function kindOf(subject: Subject): "casas" | "apartamentos" {
  return subject.propertyType && /\bcasa\b/i.test(subject.propertyType) ? "casas" : "apartamentos";
}

function inBand(price: number, subject: Subject): boolean {
  if (!subject.price) return true;
  const ratio = price / subject.price;
  return ratio >= 0.75 && ratio <= 1.25;
}

function bedsFromUrl(url: string): number | null {
  if (/monoambiente/i.test(url)) return 0;
  const match = url.match(/(\d+)-dormitorio/);
  return match ? Number(match[1]) : null;
}

async function gallitoRows(subject: Subject, fetchHtml: (url: string) => Promise<string>) {
  if (!subject.department || !subject.neighborhood || (subject.operation && /alquiler/i.test(subject.operation))) {
    return { rows: [] as Record<string, unknown>[], note: "Sin barrio para buscar en Gallito." };
  }
  const bed = bedroomSlug(subject.bedrooms);
  const base = `https://www.gallito.com.uy/inmuebles/${kindOf(subject)}/venta/${slugify(subject.department)}/${slugify(subject.neighborhood)}`;
  const url = bed ? `${base}/${bed}` : base;
  const html = await fetchHtml(url);
  const list = jsonLdNodes(html).find((node) => node["@type"] === "ItemList");
  const elements = Array.isArray(list?.itemListElement) ? list.itemListElement : [];
  const candidates: string[] = [];
  for (const element of elements) {
    const item = asRecord(asRecord(element)?.item) ?? asRecord(element);
    const link = str(item?.url);
    const offer = asRecord(item?.offers);
    const price = num(offer?.price);
    if (!link || !price || !inBand(price, subject)) continue;
    const beds = bedsFromUrl(link);
    if (subject.bedrooms != null && beds != null && beds !== subject.bedrooms) continue;
    candidates.push(link);
    if (candidates.length >= 4) break;
  }
  const details = await Promise.all(candidates.map(async (link) => {
    try {
      return { link, html: await fetchHtml(link) };
    } catch {
      return null;
    }
  }));
  const rows: Record<string, unknown>[] = [];
  for (const detail of details) {
    if (!detail) continue;
    const parsed = subjectFromJsonLd(detail.html, detail.link);
    if (!parsed?.price || !parsed.area) continue;
    if (subject.bedrooms != null && parsed.bedrooms != null && parsed.bedrooms !== subject.bedrooms) continue;
    rows.push({
      id: detail.link,
      title: parsed.title,
      price_amount_usd: parsed.price,
      m2: parsed.area,
      link: detail.link,
      latitude: parsed.lat,
      longitude: parsed.lng,
      bedrooms: parsed.bedrooms,
      img: parsed.image,
      source: "Gallito",
    });
  }
  return { rows, note: rows.length ? `${rows.length} ${rows.length === 1 ? "ficha leída" : "fichas leídas"} en la zona.` : "El listado no tenía avisos dentro del rango de precio." };
}

async function casaswebRows(subject: Subject, fetchHtml: (url: string) => Promise<string>) {
  if (!subject.department || !subject.neighborhood || (subject.operation && /alquiler/i.test(subject.operation))) {
    return { rows: [] as Record<string, unknown>[], note: "Sin barrio para buscar en Casasweb." };
  }
  const url = `https://casasweb.com/venta/${kindOf(subject)}/${slugify(subject.department)}/${slugify(subject.neighborhood)}`;
  const html = await fetchHtml(url);
  const links = casaswebLinks(html, subject);
  const details = await Promise.all(links.map(async (link) => {
    try {
      return { link, html: await fetchHtml(link) };
    } catch {
      return null;
    }
  }));
  const rows: Record<string, unknown>[] = [];
  for (const detail of details) {
    if (!detail) continue;
    const parsed = subjectFromJsonLd(detail.html, detail.link);
    if (!parsed?.price || !parsed.area || !inBand(parsed.price, subject)) continue;
    if (subject.bedrooms != null && parsed.bedrooms != null && parsed.bedrooms !== subject.bedrooms) continue;
    rows.push({
      id: detail.link,
      title: parsed.title,
      price_amount_usd: parsed.price,
      m2: parsed.area,
      link: detail.link,
      latitude: parsed.lat,
      longitude: parsed.lng,
      bedrooms: parsed.bedrooms,
      img: parsed.image,
      source: "Casasweb",
    });
  }
  return { rows, note: links.length ? `Se abrieron ${links.length} fichas del mismo dormitorio. ${rows.length} ${rows.length === 1 ? "quedó" : "quedaron"} en el rango.` : "El listado no mostró fichas de ese dormitorio." };
}

function casaswebLinks(html: string, subject: Subject): string[] {
  const links: string[] = [];
  const cards = html.split('class="item-grid');
  for (const card of cards.slice(1)) {
    const href = card.match(/href=['"](\/[^'"]*CW\d+)/i);
    if (!href) continue;
    const bedsMatch = card.match(/(\d+)\s*Dormitorio/i);
    const mono = /monoambiente/i.test(card.slice(0, 1200));
    const beds = bedsMatch ? Number(bedsMatch[1]) : mono ? 0 : null;
    if (subject.bedrooms != null && beds !== subject.bedrooms) continue;
    links.push(new URL(href[1], "https://casasweb.com").toString());
    if (links.length >= 4) break;
  }
  return links;
}

async function otherPortalRows(subject: Subject, fetchHtml: (url: string) => Promise<string>) {
  const notes: PortalNote[] = [];
  const rows: Record<string, unknown>[] = [];
  const jobs = [
    ["Gallito", () => gallitoRows(subject, fetchHtml)] as const,
    ["Casasweb", () => casaswebRows(subject, fetchHtml)] as const,
  ];
  const settled = await Promise.all(jobs.map(async ([id, run]) => {
    try {
      const result = await run();
      return { id, ...result, ok: true as const };
    } catch {
      return { id, rows: [] as Record<string, unknown>[], note: "No se pudo leer el listado.", ok: false as const };
    }
  }));
  for (const result of settled) {
    rows.push(...result.rows);
    notes.push({ id: result.id, status: "consultado" as const, note: result.note });
  }
  notes.push({ id: "Mercado Libre", status: "no_integrado", note: "Pide verificación de cuenta antes de mostrar los avisos." });
  return { rows, notes };
}
