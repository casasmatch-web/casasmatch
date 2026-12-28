export type PortalSubject = {
  price: number | null;
  area: number | null;
  bedrooms: number | null;
  lat: number | null;
  lng: number | null;
  neighborhood: string | null;
  department: string | null;
  propertyType: string | null;
  operation: string | null;
};

export type PortalNote = { id: string; status: "consultado" | "no_integrado"; note: string };

type Node = Record<string, unknown>;

function asRecord(value: unknown): Node | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Node) : null;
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

function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function bedroomSlug(bedrooms: number | null): string | null {
  if (bedrooms == null || bedrooms > 6) return null;
  if (bedrooms <= 0) return "monoambiente";
  if (bedrooms === 1) return "1-dormitorio";
  return `${bedrooms}-dormitorios`;
}

function coord(value: unknown): number | null {
  const n = num(value);
  if (n == null) return null;
  if (Math.abs(n) <= 180) return n;
  const scaled = n / 1_000_000;
  return Math.abs(scaled) <= 180 ? scaled : null;
}

export function jsonLdNodes(html: string): Node[] {
  const nodes: Node[] = [];
  const re = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(re)) {
    try {
      const data = JSON.parse(match[1]) as unknown;
      const graph = Array.isArray((data as Node)["@graph"]) ? ((data as Node)["@graph"] as unknown[]) : [data];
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

function listingNode(nodes: Node[]): Node | null {
  return nodes.find((node) => node["@type"] === "RealEstateListing") ?? null;
}

function offerPrice(listing: Node): { amount: number | null; currency: string | null } {
  const offers = listing.offers;
  const offer = Array.isArray(offers) ? asRecord(offers[0]) : asRecord(offers);
  return { amount: num(offer?.price), currency: str(offer?.priceCurrency) };
}

function publishedArea(listing: Node, floor: Node | null): number | null {
  const direct = num(floor?.value);
  if (direct != null && direct >= 15 && direct <= 5000) return direct;
  const text = `${str(listing.name) ?? ""} ${str(listing.description) ?? ""}`;
  const match = text.match(/(\d+(?:,\d+)?)\s*m(?:²|2)/i);
  if (!match) return null;
  const parsed = Number(match[1].replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 15 && parsed <= 5000 ? parsed : null;
}

function imageOf(listing: Node): string | null {
  const image = listing.image;
  if (typeof image === "string") return image;
  if (Array.isArray(image)) {
    const first = image[0];
    if (typeof first === "string") return first;
    return str(asRecord(first)?.url) ?? str(asRecord(first)?.contentUrl);
  }
  return str(asRecord(image)?.url);
}

export function subjectFromJsonLd(html: string, pageUrl: string) {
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
    image: imageOf(listing),
    description: str(listing.description)?.slice(0, 400) ?? null,
  };
}

function kindOf(subject: PortalSubject): "casas" | "apartamentos" {
  return subject.propertyType && /\bcasa\b/i.test(subject.propertyType) ? "casas" : "apartamentos";
}

function inBand(price: number, subject: PortalSubject): boolean {
  if (!subject.price) return true;
  const ratio = price / subject.price;
  return ratio >= 0.75 && ratio <= 1.25;
}

function bedsFromUrl(url: string): number | null {
  if (/monoambiente/i.test(url)) return 0;
  const match = url.match(/(\d+)-dormitorio/);
  return match ? Number(match[1]) : null;
}

async function gallitoRows(subject: PortalSubject, fetchHtml: (url: string) => Promise<string>) {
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

async function casaswebRows(subject: PortalSubject, fetchHtml: (url: string) => Promise<string>) {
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
  return { rows, note: links.length ? `Se abrieron ${links.length} fichas del mismo dormitorio. ${rows.length} quedaron en el rango.` : "El listado no mostró fichas de ese dormitorio." };
}

function casaswebLinks(html: string, subject: PortalSubject): string[] {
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

export async function otherPortalRows(subject: PortalSubject, fetchHtml: (url: string) => Promise<string>) {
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
    notes.push({ id: result.id, status: "consultado", note: result.note });
  }
  notes.push({ id: "Mercado Libre", status: "no_integrado", note: "Pide verificación de cuenta antes de mostrar los avisos." });
  return { rows, notes };
}
