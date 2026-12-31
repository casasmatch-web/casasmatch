import type { VercelRequest, VercelResponse } from "@vercel/node";
import { clientIp } from "../server/auth.js";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

type PlaceKind = "barrio" | "balneario" | "ciudad";

type Place = {
  slug: string;
  name: string;
  department: "montevideo" | "canelones" | "maldonado";
  kind: PlaceKind;
  aliases?: string[];
};

const BROAD = new Set(["ciudad-de-la-costa", "punta-del-este", "maldonado", "canelones", "montevideo"]);

const COAST_PLACES: Place[] = [
  ...([
    ["pocitos", "Pocitos"], ["pocitos-nuevo", "Pocitos Nuevo"], ["punta-carretas", "Punta Carretas"],
    ["buceo", "Buceo"], ["malvin", "Malvín"], ["malvin-norte", "Malvín Norte"], ["punta-gorda", "Punta Gorda"],
    ["carrasco", "Carrasco"], ["carrasco-norte", "Carrasco Norte"], ["centro", "Centro"], ["cordon", "Cordón"],
    ["ciudad-vieja", "Ciudad Vieja"], ["barrio-sur", "Barrio Sur"], ["palermo", "Palermo"], ["parque-rodo", "Parque Rodó"],
    ["parque-batlle", "Parque Batlle"], ["tres-cruces", "Tres Cruces"], ["la-blanqueada", "La Blanqueada"],
    ["larranaga", "Larrañaga"], ["aguada", "Aguada"], ["prado", "Prado"], ["atahualpa", "Atahualpa"],
    ["reducto", "Reducto"], ["goes", "Goes"], ["villa-munoz", "Villa Muñoz"], ["la-figurita", "La Figurita"],
    ["brazo-oriental", "Brazo Oriental"], ["union", "Unión"], ["maronas", "Maroñas"], ["la-comercial", "La Comercial"],
    ["jacinto-vera", "Jacinto Vera"], ["sayago", "Sayago"], ["penarol", "Peñarol"], ["colon", "Colón"],
    ["paso-molino", "Paso Molino"], ["belvedere", "Belvedere"], ["nuevo-paris", "Nuevo París"], ["la-teja", "La Teja"],
    ["cerro", "Cerro"], ["casabo", "Casabó"], ["punta-rieles", "Punta Rieles"], ["villa-biarritz", "Villa Biarritz"],
    ["villa-dolores", "Villa Dolores"], ["aires-puros", "Aires Puros"], ["bella-vista", "Bella Vista"],
    ["bolivar", "Bolívar"], ["capurro", "Capurro"], ["casavalle", "Casavalle"], ["cerrito", "Cerrito"],
    ["conciliacion", "Conciliación"], ["ituzaingo", "Ituzaingó"], ["jardines-del-hipodromo", "Jardines del Hipódromo"],
    ["lezica", "Lezica"], ["manga", "Manga"], ["paso-de-la-arena", "Paso de la Arena"],
    ["perez-castellanos", "Pérez Castellanos"], ["santiago-vazquez", "Santiago Vázquez"], ["villa-espanola", "Villa Española"],
  ] as const).map(([slug, name]) => ({ slug, name, department: "montevideo" as const, kind: "barrio" as const })),
  { slug: "ciudad-de-la-costa", name: "Ciudad de la Costa", department: "canelones", kind: "ciudad" },
  { slug: "shangrila", name: "Shangrilá", department: "canelones", kind: "balneario", aliases: ["shangri la", "shangri-la"] },
  { slug: "lagomar", name: "Lagomar", department: "canelones", kind: "balneario" },
  { slug: "solymar", name: "Solymar", department: "canelones", kind: "balneario" },
  { slug: "el-pinar", name: "El Pinar", department: "canelones", kind: "balneario" },
  { slug: "lomas-de-solymar", name: "Lomas de Solymar", department: "canelones", kind: "balneario" },
  { slug: "parque-de-solymar", name: "Parque de Solymar", department: "canelones", kind: "balneario" },
  { slug: "colinas-de-solymar", name: "Colinas de Solymar", department: "canelones", kind: "balneario" },
  { slug: "medanos-de-solymar", name: "Médanos de Solymar", department: "canelones", kind: "balneario", aliases: ["medanos"] },
  { slug: "pinamar", name: "Pinamar", department: "canelones", kind: "balneario" },
  { slug: "salinas", name: "Salinas", department: "canelones", kind: "balneario" },
  { slug: "marindia", name: "Marindia", department: "canelones", kind: "balneario" },
  { slug: "neptunia", name: "Neptunia", department: "canelones", kind: "balneario" },
  { slug: "atlantida-sur", name: "Atlántida Sur", department: "canelones", kind: "balneario" },
  { slug: "atlantida-norte", name: "Atlántida Norte", department: "canelones", kind: "balneario" },
  { slug: "parque-del-plata-sur", name: "Parque del Plata Sur", department: "canelones", kind: "balneario" },
  { slug: "parque-del-plata-norte", name: "Parque del Plata Norte", department: "canelones", kind: "balneario" },
  { slug: "las-toscas", name: "Las Toscas", department: "canelones", kind: "balneario" },
  { slug: "la-floresta", name: "La Floresta", department: "canelones", kind: "balneario" },
  { slug: "costa-azul", name: "Costa Azul", department: "canelones", kind: "balneario" },
  { slug: "barra-de-carrasco", name: "Barra de Carrasco", department: "canelones", kind: "balneario" },
  { slug: "san-jose-de-carrasco", name: "San José de Carrasco", department: "canelones", kind: "balneario" },
  { slug: "parque-de-carrasco", name: "Parque de Carrasco", department: "canelones", kind: "balneario", aliases: ["parque carrasco"] },
  { slug: "el-bosque", name: "El Bosque", department: "canelones", kind: "balneario" },
  { slug: "las-piedras", name: "Las Piedras", department: "canelones", kind: "ciudad" },
  { slug: "la-paz", name: "La Paz", department: "canelones", kind: "ciudad" },
  { slug: "pando", name: "Pando", department: "canelones", kind: "ciudad" },
  { slug: "canelones", name: "Canelones", department: "canelones", kind: "ciudad" },
  { slug: "santa-lucia", name: "Santa Lucía", department: "canelones", kind: "ciudad" },
  { slug: "punta-del-este", name: "Punta del Este", department: "maldonado", kind: "ciudad" },
  { slug: "maldonado", name: "Maldonado", department: "maldonado", kind: "ciudad" },
  { slug: "piriapolis", name: "Piriápolis", department: "maldonado", kind: "ciudad" },
  { slug: "san-carlos", name: "San Carlos", department: "maldonado", kind: "ciudad" },
  { slug: "pan-de-azucar", name: "Pan de Azúcar", department: "maldonado", kind: "ciudad" },
  { slug: "punta-ballena", name: "Punta Ballena", department: "maldonado", kind: "balneario" },
  { slug: "la-barra", name: "La Barra", department: "maldonado", kind: "balneario" },
  { slug: "jose-ignacio", name: "José Ignacio", department: "maldonado", kind: "balneario" },
  { slug: "manantiales", name: "Manantiales", department: "maldonado", kind: "balneario" },
  { slug: "san-rafael", name: "San Rafael", department: "maldonado", kind: "balneario" },
  { slug: "playa-brava", name: "Playa Brava", department: "maldonado", kind: "balneario" },
  { slug: "playa-mansa", name: "Playa Mansa", department: "maldonado", kind: "balneario" },
  { slug: "aidy-grill", name: "Aidy Grill", department: "maldonado", kind: "balneario" },
  { slug: "peninsula", name: "Península", department: "maldonado", kind: "balneario", aliases: ["casco viejo", "casco"] },
  { slug: "beverly-hills", name: "Beverly Hills", department: "maldonado", kind: "balneario" },
  { slug: "pinares", name: "Pinares", department: "maldonado", kind: "balneario" },
  { slug: "portezuelo", name: "Portezuelo", department: "maldonado", kind: "balneario" },
  { slug: "playa-verde", name: "Playa Verde", department: "maldonado", kind: "balneario" },
  { slug: "rincon-del-indio", name: "Rincón del Indio", department: "maldonado", kind: "balneario" },
  { slug: "laguna-del-sauce", name: "Laguna del Sauce", department: "maldonado", kind: "balneario" },
  { slug: "las-delicias", name: "Las Delicias", department: "maldonado", kind: "balneario" },
  { slug: "arcobaleno", name: "Arcobaleno", department: "maldonado", kind: "balneario" },
  { slug: "lugano", name: "Lugano", department: "maldonado", kind: "balneario" },
  { slug: "cantegril", name: "Cantegril", department: "maldonado", kind: "balneario" },
  { slug: "ocean-park", name: "Ocean Park", department: "maldonado", kind: "balneario" },
];

function placeFold(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function placeSlug(value: string): string {
  return placeFold(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const ALIASES: { key: string; place: Place }[] = [];
for (const place of COAST_PLACES) {
  const keys = new Set([place.slug.replace(/-/g, " "), placeFold(place.name), ...(place.aliases || []).map(placeFold)]);
  if (place.slug === "atlantida-sur") keys.add("atlantida");
  if (place.slug === "parque-del-plata-sur") keys.add("parque del plata");
  for (const key of keys) {
    if (key.length >= 4) ALIASES.push({ key, place });
  }
}
ALIASES.sort((a, b) => b.key.length - a.key.length);

function isCoastDepartment(department: string | null): boolean {
  const key = placeSlug(department || "");
  return key === "montevideo" || key === "canelones" || key === "maldonado";
}

function lookupPlace(department: string | null, raw: string | null): Place | null {
  if (!raw) return null;
  const dept = placeSlug(department || "");
  const key = placeFold(raw).replace(/-/g, " ").replace(/\s+/g, " ").trim();
  const hit = ALIASES.find((item) => item.key === key && (!dept || item.place.department === dept));
  return hit?.place ?? null;
}

function placeInText(department: string | null, text: string): Place | null {
  const dept = placeSlug(department || "");
  if (!isCoastDepartment(dept) || !text) return null;
  const folded = placeFold(text);
  let best: Place | null = null;
  let bestLength = 0;
  let bestAt = Infinity;
  for (const item of ALIASES) {
    if (item.place.department !== dept) continue;
    if (item.key.length < 6 && !item.key.includes(" ")) continue;
    const at = folded.indexOf(item.key);
    if (at < 0) continue;
    const before = at === 0 || /[^a-z0-9]/.test(folded[at - 1] || "");
    const after = at + item.key.length >= folded.length || /[^a-z0-9]/.test(folded[at + item.key.length] || "");
    if (!before || !after) continue;
    const specific = !BROAD.has(item.place.slug);
    const bestSpecific = best ? !BROAD.has(best.slug) : false;
    const earlier = at < bestAt;
    if (!best || (best.kind === "ciudad" && item.place.kind !== "ciudad") || (specific && !bestSpecific) || (specific === bestSpecific && earlier)) {
      best = item.place;
      bestLength = item.key.length;
      bestAt = at;
    }
  }
  return best;
}

function streetOf(address: string | null): string | null {
  if (!address) return null;
  const first = address.split(",")[0].replace(/\s+/g, " ").trim();
  if (first.length < 4 || first.length > 90) return null;
  if (/^(montevideo|canelones|maldonado|punta del este|ciudad de la costa|uruguay)$/i.test(placeFold(first))) return null;
  if (!/\d|esq|esquina|\sy\s|ruta|rambla|avenida|av\.|calle|manzana|solar|\bkm\b/i.test(first)) return null;
  return first;
}

function refinePlace(department: string | null, neighborhood: string | null, text: string): { place: Place | null; note: string | null } {
  const current = lookupPlace(department, neighborhood);
  const fromText = placeInText(department, text);
  if (fromText && (!current || (BROAD.has(current.slug) && !BROAD.has(fromText.slug)))) {
    const note = current && current.slug !== fromText.slug
      ? `La ficha decía ${current.name}. El título nombra ${fromText.name} y se busca ese lugar.`
      : null;
    return { place: fromText, note };
  }
  return { place: current, note: null };
}

const PLACE_POINT: Record<string, [number, number, number]> = {
  pocitos: [-34.908, -56.151, 4], "pocitos-nuevo": [-34.902, -56.145, 3], "punta-carretas": [-34.923, -56.159, 3],
  buceo: [-34.898, -56.126, 3.5], malvin: [-34.893, -56.1, 3.5], "malvin-norte": [-34.883, -56.108, 3.5],
  "punta-gorda": [-34.885, -56.08, 3], carrasco: [-34.885, -56.055, 5], "carrasco-norte": [-34.868, -56.06, 5],
  centro: [-34.906, -56.191, 3], cordon: [-34.901, -56.176, 3], "ciudad-vieja": [-34.907, -56.208, 2.5],
  "barrio-sur": [-34.912, -56.193, 2.5], palermo: [-34.912, -56.18, 2.5], "parque-rodo": [-34.915, -56.166, 2.5],
  "parque-batlle": [-34.895, -56.165, 3], "tres-cruces": [-34.894, -56.17, 2.5], "la-blanqueada": [-34.888, -56.155, 3],
  larranaga: [-34.89, -56.155, 3], aguada: [-34.887, -56.19, 3], prado: [-34.865, -56.2, 4.5],
  atahualpa: [-34.87, -56.18, 3], reducto: [-34.888, -56.178, 2.5], goes: [-34.88, -56.185, 2.5],
  "villa-munoz": [-34.89, -56.18, 2.5], "la-figurita": [-34.878, -56.178, 2.5], "brazo-oriental": [-34.872, -56.17, 3],
  union: [-34.878, -56.14, 3], maronas: [-34.865, -56.13, 4], "la-comercial": [-34.888, -56.172, 2.5],
  "jacinto-vera": [-34.878, -56.185, 2.5], sayago: [-34.84, -56.21, 4], penarol: [-34.825, -56.2, 4],
  colon: [-34.8, -56.22, 5], "paso-molino": [-34.86, -56.22, 3], belvedere: [-34.855, -56.225, 3],
  "nuevo-paris": [-34.845, -56.245, 3.5], "la-teja": [-34.87, -56.23, 3], cerro: [-34.88, -56.26, 5],
  casabo: [-34.87, -56.3, 4], "punta-rieles": [-34.84, -56.09, 4], "villa-biarritz": [-34.915, -56.15, 2.5],
  "villa-dolores": [-34.9, -56.16, 2.5], "aires-puros": [-34.855, -56.185, 3.5], "bella-vista": [-34.875, -56.195, 3],
  bolivar: [-34.87, -56.195, 3], capurro: [-34.875, -56.215, 3], casavalle: [-34.825, -56.17, 4],
  cerrito: [-34.855, -56.165, 3.5], conciliacion: [-34.87, -56.14, 3], ituzaingo: [-34.855, -56.145, 3],
  "jardines-del-hipodromo": [-34.845, -56.15, 3.5], lezica: [-34.85, -56.22, 3.5], manga: [-34.82, -56.14, 4],
  "paso-de-la-arena": [-34.84, -56.28, 5], "perez-castellanos": [-34.885, -56.185, 3], "santiago-vazquez": [-34.79, -56.35, 5],
  "villa-espanola": [-34.865, -56.16, 3],
  "ciudad-de-la-costa": [-34.83, -55.95, 16], shangrila: [-34.851, -55.995, 6], lagomar: [-34.845, -55.98, 6],
  solymar: [-34.835, -55.96, 6], "el-pinar": [-34.805, -55.87, 6], "lomas-de-solymar": [-34.825, -55.96, 6],
  "parque-de-solymar": [-34.815, -55.95, 6], "colinas-de-solymar": [-34.82, -55.95, 6], "medanos-de-solymar": [-34.81, -55.94, 6],
  pinamar: [-34.8, -55.9, 6], salinas: [-34.775, -55.85, 6], marindia: [-34.77, -55.83, 6], neptunia: [-34.79, -55.88, 6],
  "atlantida-sur": [-34.772, -55.76, 6], "atlantida-norte": [-34.76, -55.75, 6],
  "parque-del-plata-sur": [-34.77, -55.72, 6], "parque-del-plata-norte": [-34.755, -55.71, 6],
  "las-toscas": [-34.77, -55.7, 6], "la-floresta": [-34.76, -55.68, 6], "costa-azul": [-34.78, -55.68, 6],
  "barra-de-carrasco": [-34.875, -56.03, 6], "san-jose-de-carrasco": [-34.855, -55.97, 6],
  "parque-de-carrasco": [-34.86, -56.0, 6], "el-bosque": [-34.84, -55.97, 6],
  "las-piedras": [-34.726, -56.219, 7], "la-paz": [-34.76, -56.223, 6], pando: [-34.717, -55.958, 7],
  canelones: [-34.523, -56.278, 10], "santa-lucia": [-34.453, -56.39, 7],
  "punta-del-este": [-34.95, -54.94, 12], maldonado: [-34.9, -54.95, 10], piriapolis: [-34.87, -55.27, 8],
  "san-carlos": [-34.79, -54.92, 8], "pan-de-azucar": [-34.78, -55.23, 8], "punta-ballena": [-34.91, -55.04, 6],
  "la-barra": [-34.91, -54.86, 6], "jose-ignacio": [-34.84, -54.63, 7], manantiales: [-34.9, -54.82, 6],
  "san-rafael": [-34.94, -54.92, 4], "playa-brava": [-34.947, -54.925, 4], "playa-mansa": [-34.94, -54.94, 5],
  "aidy-grill": [-34.95, -54.93, 3.5], peninsula: [-34.967, -54.95, 3], "beverly-hills": [-34.93, -54.94, 5],
  pinares: [-34.92, -54.9, 5], portezuelo: [-34.89, -55.0, 5], "playa-verde": [-34.88, -55.15, 6],
  "rincon-del-indio": [-34.9, -54.88, 5], "laguna-del-sauce": [-34.85, -55.05, 8], "las-delicias": [-34.91, -54.95, 5],
  arcobaleno: [-34.91, -54.89, 5], lugano: [-34.92, -54.91, 5], cantegril: [-34.92, -54.96, 5], "ocean-park": [-34.91, -54.9, 5],
};

const DEPT_BOX: Record<string, [number, number, number, number]> = {
  montevideo: [-34.98, -34.7, -56.5, -55.95],
  canelones: [-35.0, -34.15, -56.55, -55.15],
  maldonado: [-35.1, -34.3, -55.5, -54.2],
};

function uruguayPoint(lat: number | null, lng: number | null): { lat: number; lng: number } | null {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const inside = (la: number, ln: number) => la <= -30 && la >= -35.2 && ln <= -53 && ln >= -58.7;
  if (inside(lat, lng)) return { lat, lng };
  if (inside(lng, lat)) return { lat: lng, lng: lat };
  return null;
}

function pointFits(lat: number, lng: number, department: string | null, slug: string | null): boolean {
  const box = DEPT_BOX[placeSlug(department || "")];
  if (box && (lat < box[0] || lat > box[1] || lng < box[2] || lng > box[3])) return false;
  const pin = slug ? PLACE_POINT[slug] : null;
  if (!pin) return true;
  return haversine(lat, lng, pin[0], pin[1]) <= pin[2];
}

const ALLOWED = new Set([
  "www.infocasas.com.uy",
  "infocasas.com.uy",
  "www.casasymas.com.uy",
  "casasymas.com.uy",
  "www.gallito.com.uy",
  "gallito.com.uy",
  "www.casasweb.com",
  "casasweb.com",
  "casa.mercadolibre.com.uy",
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
  if (url.port && url.port !== "443") throw new Error("Solo se aceptan links en el puerto estándar.");
  if (isIP(url.hostname)) throw new Error("El link tiene que ser un sitio, no una dirección IP.");
  return url;
}

function assertListing(raw: string): URL {
  const url = parseHttps(raw);
  const path = url.pathname;
  const host = url.hostname.toLowerCase();
  if ((host.endsWith("infocasas.com.uy") || host.endsWith("casasymas.com.uy")) && !/\/\d+$/.test(path.replace(/\/$/, ""))) {
    throw new Error("Pegá el link de una publicación, no de un listado.");
  }
  if (host.endsWith("gallito.com.uy") && !/inmuebles-\d+/.test(path)) {
    throw new Error("Pegá el link de una publicación de Gallito, no de un listado.");
  }
  if (host.endsWith("casasweb.com") && !/cw\d+/i.test(path)) {
    throw new Error("Pegá el link de una publicación de Casasweb, no de un listado.");
  }
  if (host === "casa.mercadolibre.com.uy" && !/MLU-?\d+/i.test(path)) {
    throw new Error("El link de Mercado Libre no trae un id MLU. No se lee un listado ni se completa con el título.");
  }
  if (!ALLOWED.has(host) && (path === "/" || path === "")) {
    throw new Error("Pegá el link de una publicación, no de la portada del sitio.");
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

async function followTo(start: URL): Promise<{ html: string; url: URL }> {
  let current = start;
  for (let hop = 0; hop < 4; hop += 1) {
    const result = await readHtml(current);
    if (result.html != null) return { html: result.html, url: current };
    if (!result.location) throw new Error("Redirección inválida.");
    current = parseHttps(new URL(result.location, current).toString());
  }
  throw new Error("Demasiadas redirecciones.");
}

async function follow(start: URL): Promise<string> {
  return (await followTo(start)).html;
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

function searchRows(props: Record<string, unknown>): { rows: Record<string, unknown>[]; hasMore: boolean; total: number | null; lastPage: number | null } {
  const search = asRecord(asRecord(props.fetchResult)?.searchFast);
  const data = search?.data;
  const rows = Array.isArray(data) ? (data.filter((item) => asRecord(item)) as Record<string, unknown>[]) : [];
  const info = asRecord(search?.paginatorInfo);
  return { rows, hasMore: info?.hasMorePages === true, total: num(info?.total), lastPage: num(info?.lastPage) };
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

function manualSubject(body: RequestBody) {
  const department = cleanSlug(body.department);
  const neighborhood = body.neighborhood ? cleanSlug(body.neighborhood) : null;
  const kind = body.kind === "casas" ? "casas" : body.kind === "apartamentos" ? "apartamentos" : null;
  const price = num(body.price);
  const area = num(body.area);
  const bedrooms = body.bedrooms == null ? null : num(body.bedrooms);
  if (!department || !kind || !price || price < 8000 || !area || area < 15) {
    throw new Error("Para cargar a mano hacen falta departamento, tipo, precio en dólares y superficie.");
  }
  const listing = blankMarket({
    id: "manual",
    source: "Carga manual",
    url: "https://www.infocasas.com.uy/",
    title: `${kind === "casas" ? "Casa" : "Apartamento"} en ${neighborhood || department}`,
    price,
    area,
    bedrooms,
    neighborhood: neighborhood ? neighborhood.replace(/-/g, " ") : null,
    department: department.replace(/-/g, " "),
    propertyType: kind === "casas" ? "Casa" : "Apartamento",
    operation: "Venta",
    detailOpened: true,
  });
  return {
    subject: listing,
    plan: {
      kind,
      department,
      neighborhood,
      adjacent: neighborhood ? NEAR[neighborhood] || [] : [],
      primaryMaxPages: 20,
      gallitoMaxPages: 6,
      detailCap: 12,
      rent: false,
    },
    limitations: [
      "Los datos de la propiedad los cargó quien consulta. No salen de una ficha.",
      "Mercado Libre pide verificación de cuenta y no se consulta.",
      "Los sitios propios de cada inmobiliaria no se recorren.",
    ],
  };
}

function mercadoSpec(html: string, label: string): string | null {
  const match = html.match(new RegExp(`${label}</div></th>\\s*<td[^>]*>\\s*<span[^>]*>([^<]+)</span>`, "i"));
  return match?.[1]?.replace(/\s+/g, " ").trim() || null;
}

function mercadoMarket(html: string, pageUrl: string): Market {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)]
    .map((match) => {
      try {
        return asRecord(JSON.parse(match[1]));
      } catch {
        return null;
      }
    })
    .filter((item): item is Record<string, unknown> => Boolean(item));
  const product = blocks.find((item) => item["@type"] === "Product");
  if (!product) {
    throw new Error("Mercado Libre respondió la página, pero no publicó los datos de la ficha. No se usan el título ni un HTTP 200 como reemplazo.");
  }
  const offers = asRecord(product.offers);
  const currency = str(offers?.priceCurrency);
  if (currency && currency !== "USD") {
    throw new Error(`La publicación está en ${currency}. No se convierte a dólares.`);
  }
  const price = num(offers?.price);
  if (price == null) throw new Error("Mercado Libre no publicó el precio en los datos de la ficha.");
  const crumbs = blocks.find((item) => item["@type"] === "BreadcrumbList");
  const names = Array.isArray(crumbs?.itemListElement)
    ? crumbs.itemListElement.map((item) => str(asRecord(asRecord(item)?.item)?.name) || "").filter(Boolean)
    : [];
  const departments = ["Artigas", "Canelones", "Cerro Largo", "Colonia", "Durazno", "Flores", "Florida", "Lavalleja", "Maldonado", "Montevideo", "Paysandú", "Río Negro", "Rivera", "Rocha", "Salto", "San José", "Soriano", "Tacuarembó", "Treinta y Tres"];
  const department = departments.find((name) => names.some((crumb) => slugify(crumb) === slugify(name))) || null;
  const generic = new Set(["inmuebles", "casas", "apartamentos", "departamentos", "venta", "alquiler", "propiedades-individuales", "otras", "otros"]);
  const deptSlug = department ? slugify(department) : "";
  const deptAt = department ? names.findIndex((name) => slugify(name) === deptSlug) : -1;
  const neighborhood = deptAt < 0 ? null : names.slice(deptAt + 1).find((name) => {
    const slug = slugify(name);
    return slug.length >= 3 && slug !== deptSlug && !generic.has(slug);
  }) || null;
  const propertyType = names.some((name) => slugify(name) === "casas") ? "Casa" : names.some((name) => /apartamento|departamento/.test(slugify(name))) ? "Apartamento" : null;
  if (!propertyType) throw new Error("La ficha no dice si es casa o apartamento. No se asume uno.");
  if (!names.some((name) => slugify(name) === "venta" || slugify(name) === "alquiler")) {
    throw new Error("La ficha no dice si es venta o alquiler. No se asume una operación.");
  }
  const operation = names.some((name) => slugify(name) === "alquiler") ? "Alquiler" : "Venta";
  const bedrooms = num(mercadoSpec(html, "Dormitorios"));
  const bathrooms = num(mercadoSpec(html, "Baños"));
  const garages = num(mercadoSpec(html, "Cocheras"));
  const totalArea = html.match(/(\d{2,5})\s*m²\s*totales/i);
  const privateArea = num(mercadoSpec(html, "Área privada")?.replace(/[^\d]/g, ""));
  const lot = html.match(/terreno de\s*([\d.]{3,7})\s*m/i);
  const lotMeters = lot ? Number(lot[1].replace(/\./g, "")) : null;
  const item = blankMarket({
    id: str(product.sku) || str(product.productID) || pageUrl,
    source: "Mercado Libre",
    url: pageUrl.split("#")[0],
    title: (str(product.name) || "Propiedad").slice(0, 140),
    price,
    area: totalArea ? Number(totalArea[1]) : privateArea,
    areaTerrain: lotMeters != null && lotMeters >= 100 && lotMeters <= 100000 ? lotMeters : null,
    bedrooms,
    bathrooms,
    garage: garages == null ? null : garages > 0,
    neighborhood,
    department,
    image: str(product.image),
    propertyType,
    operation,
    detailOpened: true,
    description: str(offers?.availability) ? `La ficha declara ${str(offers?.availability)}. No se revalidó.` : null,
  });
  return item;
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

const calls = new Map<string, { n: number; reset: number }>();

function allowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  return origin === "https://www.casasmatch.store" || origin === "https://casasmatch.store" || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1");
}

async function tooMany(ip: string): Promise<boolean> {
  const now = Date.now();
  const row = calls.get(ip);
  if (!row || row.reset < now) calls.set(ip, { n: 1, reset: now + 10 * 60_000 });
  else if (++row.n > 180) return true;
  const base = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!base || !token) return false;
  const key = `cm:analyze:${ip.replace(/[^a-zA-Z0-9:.]/g, "").slice(0, 64) || "unknown"}`;
  try {
    const response = await fetch(`${base.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([["INCR", key], ["EXPIRE", key, "600"]]),
    });
    if (!response.ok) return false;
    const payload = await response.json() as { result?: Array<{ result?: number }> } | Array<{ result?: number }>;
    const first = Array.isArray(payload) ? payload[0] : payload.result?.[0];
    const count = Number(first?.result);
    return Number.isFinite(count) && count > 180;
  } catch {
    return false;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const origin = typeof req.headers.origin === "string" ? req.headers.origin : undefined;
  if (!allowedOrigin(origin)) return res.status(403).json({ error: "Origen no permitido" });
  if (await tooMany(clientIp(req.headers))) return res.status(429).json({ error: "Demasiadas consultas. Esperá unos minutos." });
  const body = (typeof req.body === "string" ? safeJson(req.body) : req.body) || {};
  try {
    if (body.action === "infocasas" || body.action === "casasymas") return res.status(200).json(await collectInfoCasas(body));
    if (body.action === "gallito") return res.status(200).json(await collectGallito(body));
    if (body.action === "casasweb") return res.status(200).json(await collectCasasweb(body));
    if (body.action === "details") return res.status(200).json(await collectDetails(body));
    if (body.action === "manual") return res.status(200).json(manualSubject(body));
    const url = typeof body.url === "string" ? body.url.trim() : "";
    if (!url || url.length > 500) return res.status(400).json({ error: "URL requerida" });
    return res.status(200).json(await collectSubject(url));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al analizar el link";
    return res.status(422).json({ error: message });
  }
}

type RequestBody = {
  action?: string;
  url?: string;
  kind?: string;
  department?: string;
  neighborhood?: string;
  page?: number;
  urls?: unknown;
  price?: number;
  area?: number;
  bedrooms?: number;
};

function safeJson(raw: string): RequestBody | null {
  try {
    return JSON.parse(raw) as RequestBody;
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
      const pile = Array.isArray(data) ? data : [data];
      for (const entry of pile) {
        const rec = asRecord(entry);
        if (!rec) continue;
        const graph = Array.isArray(rec["@graph"]) ? rec["@graph"] : null;
        if (graph) {
          for (const node of graph) {
            const item = asRecord(node);
            if (item) nodes.push(item);
          }
        } else nodes.push(rec);
      }
    } catch {
      // ignore broken blocks
    }
  }
  return nodes;
}

function nodeTypes(node: Record<string, unknown>): string[] {
  const value = node["@type"];
  if (Array.isArray(value)) return value.map((item) => String(item));
  return value ? [String(value)] : [];
}

function listingNode(nodes: Record<string, unknown>[]): Record<string, unknown> | null {
  return nodes.find((node) => nodeTypes(node).includes("RealEstateListing")) ?? null;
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

type Market = {
  id: string;
  source: string;
  url: string;
  title: string;
  price: number | null;
  area: number | null;
  areaTerrain: number | null;
  areaExterior: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  garage: boolean | null;
  elevator: boolean | null;
  balcony: boolean | null;
  terrace: boolean | null;
  balconyOrTerrace: boolean | null;
  patio: boolean | null;
  barbecue: boolean | null;
  pool: boolean | null;
  gym: boolean | null;
  laundry: boolean | null;
  ac: boolean | null;
  heating: boolean | null;
  living: boolean | null;
  serviceRoom: boolean | null;
  expenses: number | null;
  floor: number | null;
  disposition: "frente" | "contrafrente" | "interior" | null;
  loan: boolean | null;
  rented: boolean | null;
  needsReform: boolean | null;
  neighborhood: string | null;
  balneario: string | null;
  street: string | null;
  department: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  image: string | null;
  propertyType: string | null;
  operation: string | null;
  description: string | null;
  detailOpened: boolean;
  advertiserName: string | null;
  advertiserProfile: string | null;
  listedAsDepartment?: boolean;
};

const NEAR: Record<string, { slug: string; name: string; maxPages: number }[]> = {
  aguada: [
    { slug: "reducto", name: "Reducto", maxPages: 3 },
    { slug: "goes", name: "Goes", maxPages: 1 },
    { slug: "ciudad-vieja", name: "Ciudad Vieja", maxPages: 1 },
    { slug: "prado", name: "Prado", maxPages: 1 },
    { slug: "centro", name: "Centro", maxPages: 1 },
  ],
  centro: [
    { slug: "aguada", name: "Aguada", maxPages: 2 },
    { slug: "ciudad-vieja", name: "Ciudad Vieja", maxPages: 1 },
  ],
  prado: [
    { slug: "aguada", name: "Aguada", maxPages: 2 },
    { slug: "reducto", name: "Reducto", maxPages: 2 },
    { slug: "atahualpa", name: "Atahualpa", maxPages: 1 },
  ],
  atahualpa: [
    { slug: "prado", name: "Prado", maxPages: 1 },
  ],
  pocitos: [
    { slug: "buceo", name: "Buceo", maxPages: 1 },
    { slug: "punta-carretas", name: "Punta Carretas", maxPages: 1 },
  ],
  "punta-carretas": [
    { slug: "pocitos", name: "Pocitos", maxPages: 1 },
  ],
  buceo: [
    { slug: "pocitos", name: "Pocitos", maxPages: 1 },
    { slug: "malvin", name: "Malvín", maxPages: 1 },
  ],
  malvin: [
    { slug: "buceo", name: "Buceo", maxPages: 1 },
    { slug: "malvin-nuevo", name: "Malvín Nuevo", maxPages: 1 },
  ],
  cordon: [
    { slug: "centro", name: "Centro", maxPages: 1 },
    { slug: "parque-rodo", name: "Parque Rodó", maxPages: 1 },
  ],
};

function blankMarket(partial: Pick<Market, "id" | "source" | "url" | "title"> & Partial<Market>): Market {
  return {
    price: null,
    area: null,
    areaTerrain: null,
    areaExterior: null,
    bedrooms: null,
    bathrooms: null,
    garage: null,
    elevator: null,
    balcony: null,
    terrace: null,
    balconyOrTerrace: null,
    patio: null,
    barbecue: null,
    pool: null,
    gym: null,
    laundry: null,
    ac: null,
    heating: null,
    living: null,
    serviceRoom: null,
    expenses: null,
    floor: null,
    disposition: null,
    loan: null,
    rented: null,
    needsReform: null,
    neighborhood: null,
    balneario: null,
    street: null,
    department: null,
    address: null,
    lat: null,
    lng: null,
    image: null,
    propertyType: null,
    operation: "Venta",
    description: null,
    detailOpened: false,
    advertiserName: null,
    advertiserProfile: null,
    ...partial,
  };
}

function fold(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function cleanSlug(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const slug = value.trim().toLowerCase();
  return /^[a-z0-9-]{2,40}$/.test(slug) ? slug : null;
}

function applyText(item: Market, text: string) {
  const t = fold(text);
  if (item.loan == null) {
    if (/no acepta prestamo/.test(t)) item.loan = false;
    else if (/acepta prestamo|apto banco|prestamo bancario/.test(t)) item.loan = true;
  }
  if (item.rented == null) {
    if (/actualmente alquilad|se encuentra alquilad|esta alquilad/.test(t)) item.rented = true;
    else if (/desocupad/.test(t)) item.rented = false;
  }
  if (item.needsReform == null) {
    if (/a reciclar|para reciclar|a refaccionar|necesita reforma/.test(t)) item.needsReform = true;
    else if (/a estrenar|excelente estado|impecable/.test(t)) item.needsReform = false;
  }
  if (/sin garaje|sin garage|sin cochera/.test(t) && item.garage !== true) item.garage = false;
  if (/sin ascensor/.test(t) && item.elevator !== true) item.elevator = false;
  if (item.disposition == null) {
    if (/contrafrente/.test(t)) item.disposition = "contrafrente";
    else if (/\binterior\b/.test(t)) item.disposition = "interior";
    else if (/al frente(?!\s+de\b)/.test(t)) item.disposition = "frente";
  }
  if (/planta baja/.test(t) && item.floor == null) item.floor = 0;
}

function applyCoast(item: Market): string | null {
  item.street = streetOf(item.address);
  const point = uruguayPoint(item.lat, item.lng);
  item.lat = point?.lat ?? null;
  item.lng = point?.lng ?? null;
  if (!isCoastDepartment(item.department)) return null;
  const refined = refinePlace(item.department, item.neighborhood, `${item.title}. ${item.address || ""}`);
  if (refined.place) {
    const keepNamedBarrio = BROAD.has(refined.place.slug)
      && Boolean(item.neighborhood)
      && placeFold(item.neighborhood || "") !== placeFold(refined.place.name)
      && !lookupPlace(item.department, item.neighborhood);
    if (!keepNamedBarrio) {
      item.neighborhood = refined.place.name;
      item.balneario = refined.place.kind === "balneario" ? refined.place.name : null;
    }
  }
  if (item.lat != null && item.lng != null && !pointFits(item.lat, item.lng, item.department, refined.place?.slug || lookupPlace(item.department, item.neighborhood)?.slug || null)) {
    item.lat = null;
    item.lng = null;
  }
  return refined.note;
}
function facilityNames(listing: Record<string, unknown>): string[] {
  if (!Array.isArray(listing.facilities)) return [];
  return listing.facilities.map((item) => str(asRecord(item)?.name) || "").filter(Boolean);
}

function infoMarket(listing: Record<string, unknown>, forcedUrl?: string): Market {
  const locations = asRecord(listing.locations);
  const expenses = asRecord(listing.commonExpenses);
  const names = facilityNames(listing);
  const has = (pattern: RegExp) => names.some((name) => pattern.test(name));
  const baths = num(listing.bathrooms);
  const link = forcedUrl || str(listing.link) || "";
  const url = link.startsWith("http") ? link : `https://www.infocasas.com.uy${link.startsWith("/") ? "" : "/"}${link}`;
  const description = str(listing.description)?.slice(0, 700) ?? null;
  const owner = asRecord(listing.owner);
  const ownerLink = str(owner?.inmoPropsLink) || str(owner?.inmoLink);
  const item = blankMarket({
    id: listing.id != null ? String(listing.id) : url,
    source: "InfoCasas",
    url,
    title: (str(listing.title) || "Propiedad").slice(0, 140),
    price: usdPrice(listing),
    area: num(listing.m2) ?? num(listing.m2Built) ?? num(listing.m2apto),
    areaTerrain: num(listing.m2Terrain),
    areaExterior: num(listing.m2Terrace),
    bedrooms: num(listing.bedrooms),
    bathrooms: baths != null && baths > 0 ? baths : null,
    garage: has(/garaje|garage|cochera/i) ? true : num(listing.garage) == null ? null : num(listing.garage)! > 0,
    elevator: has(/ascensor/i) ? true : null,
    balcony: has(/^balc[oó]n$/i) ? true : null,
    terrace: has(/^terraza$/i) ? true : null,
    balconyOrTerrace: has(/balc[oó]n\s*\/\s*terraza/i) ? true : null,
    patio: has(/patio|jardin/i) ? true : null,
    barbecue: has(/parrillero|barbacoa/i) ? true : null,
    pool: has(/piscina/i) ? true : null,
    gym: has(/\bgym\b|gimnasio/i) ? true : null,
    laundry: has(/lavadero|lavander/i) ? true : null,
    ac: has(/^aire acondicionado$/i) ? true : null,
    heating: has(/calefacci[oó]n|losa radiante/i) ? true : null,
    living: has(/living/i) ? true : null,
    serviceRoom: has(/servicio/i) ? true : null,
    expenses: expenses && expenses.hidePrice !== true ? num(expenses.amount) : null,
    floor: num(listing.floor),
    neighborhood: firstName(locations?.neighbourhood) ?? firstName(locations?.neighborhood),
    department: firstName(locations?.state),
    address: listing.showAddress === false ? null : str(listing.address),
    lat: num(listing.latitude),
    lng: num(listing.longitude),
    image: imageOf(listing),
    propertyType: firstName(listing.property_type) ?? (num(listing.typeID) === 1 ? "Casa" : num(listing.typeID) === 2 ? "Apartamento" : null),
    operation: firstName(listing.operation_type) ?? str(listing.operation_type) ?? "Venta",
    description,
    detailOpened: true,
    advertiserName: str(owner?.name)?.replace(/\s+/g, " ").trim() || null,
    advertiserProfile: ownerLink ? (ownerLink.startsWith("http") ? ownerLink : `https://www.infocasas.com.uy${ownerLink.startsWith("/") ? "" : "/"}${ownerLink}`) : null,
  });
  if (description) applyText(item, `${item.title}. ${description}`);
  else applyText(item, item.title);
  return item;
}

function marketFromJsonLd(html: string, pageUrl: string): Market | null {
  const parsed = subjectFromJsonLd(html, pageUrl);
  if (!parsed) return null;
  const host = new URL(pageUrl).hostname.toLowerCase();
  const node = listingNode(jsonLdNodes(html));
  const seller = asRecord(node?.seller) || asRecord(node?.provider);
  const sellerName = str(seller?.name);
  const item = blankMarket({
    id: pageUrl,
    source: host.includes("gallito") ? "Gallito" : "Casasweb",
    url: pageUrl,
    title: parsed.title.slice(0, 140),
    price: parsed.price,
    area: parsed.area,
    bedrooms: parsed.bedrooms,
    bathrooms: parsed.bathrooms,
    lat: parsed.lat,
    lng: parsed.lng,
    neighborhood: parsed.neighborhood,
    department: parsed.department,
    propertyType: parsed.propertyType,
    operation: parsed.operation,
    image: parsed.image,
    description: parsed.description,
    detailOpened: true,
    advertiserName: sellerName && !/gallito|casasweb|mercadolibre/i.test(sellerName) ? sellerName : null,
    advertiserProfile: str(seller?.url),
  });
  applyText(item, `${parsed.title}. ${parsed.description || ""}`);
  return item;
}

function searchTarget(body: RequestBody, portal: "infocasas" | "gallito" | "casasweb") {
  const kind = body.kind === "casas" ? "casas" : "apartamentos";
  const department = cleanSlug(body.department);
  const neighborhood = body.neighborhood ? cleanSlug(body.neighborhood) : null;
  const page = Number(body.page || 1);
  return { kind, department, neighborhood, page };
}

async function collectInfoCasas(body: RequestBody) {
  const target = searchTarget(body, "infocasas");
  const casasYMas = body.action === "casasymas";
  const origin = casasYMas ? "https://www.casasymas.com.uy" : "https://www.infocasas.com.uy";
  const source = casasYMas ? "Casas y Más" : "InfoCasas";
  if (!target.department || !Number.isInteger(target.page) || target.page < 1 || target.page > 20) {
    return { ok: false, listings: [], error: "Búsqueda inválida.", page: target.page };
  }
  const root = target.neighborhood
    ? `${origin}/venta/${target.kind}/${target.department}/${target.neighborhood}`
    : `${origin}/venta/${target.kind}/${target.department}`;
  try {
    const page = await followTo(parseHttps(pageUrl(root, target.page)));
    const asked = (target.neighborhood || "").replace(/-/g, " ");
    const collapsed = Boolean(target.neighborhood && !page.url.pathname.toLowerCase().split("/").includes(target.neighborhood));
    const props = pagePropsOf(page.html);
    const bundle = props ? searchRows(props) : { rows: [], hasMore: false, total: null, lastPage: null };
    const listings = bundle.rows.map((row) => {
      const item = infoMarket(row);
      const link = str(row.link) || "";
      if (link.startsWith("/")) item.url = `${origin}${link}`;
      item.source = source;
      applyCoast(item);
      return item;
    });
    const names = listings.map((item) => item.neighborhood).filter((name): name is string => Boolean(name));
    const hits = names.filter((name) => fold(name).includes(asked) || asked.includes(fold(name))).length;
    const rejected = Boolean(asked && !collapsed && names.length >= 5 && hits / names.length < 0.4);
    const departmentFallback = Boolean(asked && collapsed && listings.length);
    if (departmentFallback) {
      for (const item of listings) item.listedAsDepartment = true;
    }
    return {
      ok: true,
      page: target.page,
      total: bundle.total,
      lastPage: bundle.lastPage,
      listings: rejected ? [] : listings,
      rejected,
      departmentFallback,
      note: rejected
        ? `La búsqueda ${target.neighborhood} no devolvió ese barrio. No se mezcló otro listado.`
        : departmentFallback
          ? `${source} no tiene una página de ${asked}. Muestra las casas de ${target.department.replace(/-/g, " ")}. Esas entran; un barrio con otro nombre queda afuera.`
          : null,
    };
  } catch (err) {
    return { ok: false, listings: [], page: target.page, error: err instanceof Error ? err.message : "No se pudo leer InfoCasas." };
  }
}

async function gallitoList(kind: string, department: string, neighborhood: string, page: number) {
  const base = `https://www.gallito.com.uy/inmuebles/${kind}/venta/${department}/${neighborhood}`;
  const url = page === 1 ? base : `${base}?pag=${page}`;
  const html = await follow(parseHttps(url));
  const list = jsonLdNodes(html).find((node) => node["@type"] === "ItemList");
  const elements = Array.isArray(list?.itemListElement) ? list.itemListElement : [];
  const listings: Market[] = [];
  for (const element of elements) {
    const item = asRecord(asRecord(element)?.item) ?? asRecord(element);
    const link = str(item?.url);
    const offer = asRecord(item?.offers);
    const price = num(offer?.price);
    if (!link) continue;
    listings.push(blankMarket({
      id: link,
      source: "Gallito",
      url: link,
      title: (str(item?.name) || "Propiedad").slice(0, 140),
      price,
      bedrooms: bedsFromUrl(link),
      neighborhood: neighborhood.replace(/-/g, " "),
      department,
      propertyType: kind === "casas" ? "Casa" : "Apartamento",
      detailOpened: false,
    }));
  }
  return { listings, hasNext: html.includes(`pag=${page + 1}`), announced: num(list?.numberOfItems) };
}

async function collectGallito(body: RequestBody) {
  const target = searchTarget(body, "gallito");
  if (!target.department || !target.neighborhood || !Number.isInteger(target.page) || target.page < 1 || target.page > 8) {
    return { ok: false, listings: [], error: "Búsqueda inválida.", page: target.page };
  }
  try {
    let place = target.neighborhood;
    let departmentFallback = false;
    let page = await gallitoList(target.kind, target.department, place, target.page);
    if (!page.listings.length && place !== target.department) {
      page = await gallitoList(target.kind, target.department, target.department, target.page);
      place = target.department;
      departmentFallback = page.listings.length > 0;
      if (departmentFallback) {
        for (const item of page.listings) item.listedAsDepartment = true;
      }
    }
    for (const item of page.listings) applyCoast(item);
    return {
      ok: true,
      page: target.page,
      listings: page.listings,
      hasNext: page.hasNext,
      announced: page.announced,
      departmentFallback,
      note: departmentFallback
        ? `Gallito no publica ${target.neighborhood.replace(/-/g, " ")}. Se tomaron las casas de ${target.department.replace(/-/g, " ")}.`
        : null,
    };
  } catch (err) {
    return { ok: false, listings: [], page: target.page, error: err instanceof Error ? err.message : "No se pudo leer Gallito." };
  }
}

function casaswebCards(html: string, kind: string, department: string, neighborhood: string): Market[] {
  const out: Market[] = [];
  const seen = new Set<string>();
  for (const card of html.split('class="item-grid').slice(1)) {
    const href = card.match(/href=['"](\/[^'"]*CW\d+)/i);
    if (!href) continue;
    const url = new URL(href[1], "https://casasweb.com").toString();
    if (seen.has(url)) continue;
    seen.add(url);
    const bedsMatch = card.match(/(\d+)\s*Dormitorio/i);
    const mono = /monoambiente/i.test(card.slice(0, 1500));
    const built = card.match(/Edificados:\s*(?:<\/b>\s*)?(\d+)/i);
    const title = card.match(/alt=['"]([^'"]+)['"]/i)?.[1] || "Propiedad";
    const garage = /garaje\(\s*[1-9]/i.test(card) ? true : /sin garaje/i.test(card) ? false : null;
    out.push(blankMarket({
      id: url,
      source: "Casasweb",
      url,
      title: title.slice(0, 140),
      bedrooms: bedsMatch ? Number(bedsMatch[1]) : mono ? 0 : null,
      area: built ? Number(built[1]) : null,
      garage,
      neighborhood: neighborhood.replace(/-/g, " "),
      department,
      propertyType: kind === "casas" ? "Casa" : "Apartamento",
      detailOpened: false,
    }));
  }
  return out;
}

async function collectCasasweb(body: RequestBody) {
  const target = searchTarget(body, "casasweb");
  if (!target.department || !target.neighborhood) return { ok: false, listings: [], error: "Búsqueda inválida." };
  const specific = `https://casasweb.com/venta/${target.kind}/${target.department}/${target.neighborhood}`;
  const departmentUrl = `https://casasweb.com/venta/${target.kind}/${target.department}`;
  try {
    let html: string;
    let place = target.neighborhood;
    let departmentFallback = false;
    try {
      html = await follow(parseHttps(specific));
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (!/404/.test(message)) throw err;
      html = await follow(parseHttps(departmentUrl));
      place = target.department;
      departmentFallback = true;
    }
    const listings = casaswebCards(html, target.kind, target.department, place);
    if (departmentFallback) {
      for (const item of listings) item.listedAsDepartment = true;
    }
    for (const item of listings) applyCoast(item);
    return {
      ok: true,
      listings,
      departmentFallback,
      note: departmentFallback
        ? `Casasweb no tiene una página de ${target.neighborhood.replace(/-/g, " ")}. Se tomaron las casas de ${target.department.replace(/-/g, " ")}.`
        : "Casasweb muestra una sola página. page=2 repite los mismos avisos, así que no se pagina.",
      announced: listings.length,
    };
  } catch (err) {
    return { ok: false, listings: [], error: err instanceof Error ? err.message : "No se pudo leer Casasweb." };
  }
}

async function collectDetails(body: RequestBody) {
  const urls = Array.isArray(body.urls) ? body.urls.filter((item): item is string => typeof item === "string").slice(0, 3) : [];
  const errors: string[] = [];
  const settled = await Promise.all(urls.map(async (raw) => {
    try {
      const html = await follow(assertListing(raw));
      return marketFromJsonLd(html, raw);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "No se pudo abrir una ficha.");
      return null;
    }
  }));
  return { ok: true, listings: settled.filter((item): item is Market => Boolean(item)).map((item) => { applyCoast(item); return item; }), errors };
}

const DEPARTMENT_NAMES = ["montevideo", "canelones", "maldonado", "colonia", "san jose", "paysandu", "salto", "rivera", "tacuarembo", "durazno", "florida", "lavalleja", "rocha", "cerro largo", "soriano", "rio negro", "artigas", "flores", "treinta y tres"];

function metaContent(html: string, key: string): string | null {
  const pattern = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${key}["']`, "i");
  const match = html.match(pattern);
  const value = match?.[1] || match?.[2];
  return value ? value.replace(/&/g, "&").replace(/&#39;/g, "'").trim() : null;
}

function shortText(html: string): string {
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1] || "";
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, " ") || "";
  return `${title} ${h1} ${metaContent(html, "description") || ""} ${metaContent(html, "og:title") || ""} ${metaContent(html, "og:description") || ""}`.replace(/\s+/g, " ");
}

function usdIn(text: string): number | null {
  const match = text.match(/(?:usd|u\$s|u\/\$s|us\$|d[oó]lares)\s*\$?\s*(\d{1,3}(?:[.,\s]\d{3})+|\d{4,7})|(\d{1,3}(?:[.,]\d{3})+)\s*(?:usd|u\$s|u\/\$s|us\$)/i);
  const raw = match?.[1] || match?.[2];
  if (!raw) return null;
  const amount = Number(raw.replace(/[^\d]/g, ""));
  return amount >= 8000 && amount <= 20000000 ? amount : null;
}

function areaIn(text: string): number | null {
  const patterns = [
    /(\d{2,4}(?:[.,]\d+)?)\s*m\s*(?:²|2)/i,
    /(\d{2,4}(?:[.,]\d+)?)\s*(?:mts2|mt2|metros cuadrados)/i,
    /(?:m2|m²|sup\.?\s*propia|superficie|propios m2|total m2)\s*[:\s]*(\d{2,4})/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const area = Number((match[1] || match[2] || "").replace(",", "."));
    if (area >= 15 && area <= 5000) return area;
  }
  return null;
}

function decodeBasic(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&ntilde;/gi, "ñ")
    .replace(/&aacute;/gi, "á")
    .replace(/&eacute;/gi, "é")
    .replace(/&iacute;/gi, "í")
    .replace(/&oacute;/gi, "ó")
    .replace(/&uacute;/gi, "ú");
}

function featureList(html: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const match of html.matchAll(/<li[^>]*>\s*([^<]{2,48}?)\s*:\s*(?:<[^>]*>\s*)*([^<]{1,80})/gi)) {
    const label = placeFold(decodeBasic(match[1])).replace(/\s+/g, " ").trim();
    const value = decodeBasic(match[2]).replace(/\s+/g, " ").trim();
    if (label && value && value.length < 80 && !out[label]) out[label] = value;
  }
  return out;
}

function headingText(html: string, tag: string): string {
  return [...html.matchAll(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi"))]
    .map((match) => decodeBasic(match[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" ");
}
function detailValues(html: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const match of html.matchAll(/<(?:strong|b)>([^<]{2,40})<\/(?:strong|b)>\s*<span[^>]*>([\s\S]*?)<\/span>/gi)) {
    const label = placeFold(match[1]);
    const value = match[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (value && value.length < 80 && !out[label]) out[label] = value;
  }
  return out;
}

function placeFromCopy(text: string): Place | null {
  const explicit = departmentIn(text);
  const depts = explicit && isCoastDepartment(explicit) ? [placeSlug(explicit)] : ["maldonado", "canelones", "montevideo"];
  const pick = (source: string) => {
    let best: Place | null = null;
    for (const dept of depts) {
      const found = placeInText(dept, source);
      if (found && (!best || (best.kind === "ciudad" && found.kind !== "ciudad") || (BROAD.has(best.slug) && !BROAD.has(found.slug)))) best = found;
    }
    return best;
  };
  return pick(text.replace(/vista[^.!]{0,90}/gi, " ")) || pick(text);
}

function barrioLabel(raw: string | null, department: string | null): string | null {
  if (!raw) return null;
  const dept = placeFold(department || "");
  const folded = placeFold(raw).replace(/\s+/g, " ").trim();
  const name = dept && folded.endsWith(` ${dept}`) ? folded.slice(0, folded.length - dept.length).trim() : folded;
  if (!name || name === dept || name.length < 3) return null;
  return name.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function departmentIn(text: string): string | null {
  const labeled = text.match(/departamento\s*[:\-]?\s*([a-záéíóúñ\s]{4,20})/i);
  if (labeled) {
    const named = departmentNameOf(labeled[1]);
    if (named) return named;
  }
  return departmentNameOf(text);
}

function departmentNameOf(text: string): string | null {
  const folded = placeFold(text);
  let found: string | null = null;
  for (const name of DEPARTMENT_NAMES) {
    const at = folded.indexOf(name);
    if (at < 0) continue;
    const before = at === 0 || /[^a-z0-9]/.test(folded[at - 1] || "");
    const after = at + name.length >= folded.length || /[^a-z0-9]/.test(folded[at + name.length] || "");
    if (before && after && (!found || name.length > found.length)) found = name;
  }
  if (!found) return null;
  return found.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function areaFromFeatures(features: Record<string, string>): number | null {
  for (const [label, value] of Object.entries(features)) {
    if (!/m2|superficie|sup\.?\s*propia|metros/.test(label)) continue;
    const area = areaIn(`${value} m2`);
    if (area) return area;
  }
  return null;
}

function agencyMarket(html: string, pageUrl: string): Market | null {
  const nodes = jsonLdNodes(html);
  const node = nodes.find((item) => {
    const types = nodeTypes(item);
    return types.some((type) => /RealEstateListing|Apartment|House|SingleFamily|Residence|Product|Offer/i.test(type)) && (item.offers || item.floorSize || item.numberOfBedrooms || asRecord(item.about));
  }) || nodes.find((item) => item.offers || item.floorSize) || null;
  const about = asRecord(node?.about) || node;
  const address = asRecord(about?.address) || asRecord(node?.address);
  const geo = asRecord(about?.geo) || asRecord(node?.geo);
  const floor = asRecord(about?.floorSize) || asRecord(node?.floorSize);
  const offer = node ? offerPrice(node) : { amount: null, currency: null };
  const text = shortText(html);
  const details = detailValues(html);
  const features = featureList(html);
  const h1 = headingText(html, "h1");
  const h2 = headingText(html, "h2");
  const seller = asRecord(node?.seller) || asRecord(node?.provider);
  const name = (str(node?.name) || metaContent(html, "og:title") || h1 || text.slice(0, 140)).replace(/\s+-\s*$/, "").trim();
  const types = node ? nodeTypes(node).concat(nodeTypes(about || {})) : [];
  const kindLabel = details.tipo || "";
  const house = /casa/i.test(kindLabel) || types.some((type) => /House|SingleFamily/i.test(type)) || (!kindLabel && /\bcasa\b/i.test(name) && !/apart|monoambiente/i.test(name));
  const featureBlob = Object.entries(features).map(([label, value]) => `${label} ${value}`).join(". ");
  const bodyText = decodeBasic(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
  const priceText = `${details.precio || ""} ${h2} ${featureBlob} ${html.match(/class="price"[^>]*>[^<]{0,40}/i)?.[0] || ""}`;
  const salePrice = usdIn((bodyText.match(/venta\s+(?:usd|u\$s|u\/\$s|us\$)\s*\$?\s*[\d.,]+/i) || [])[0] || "");
  const price = offer.currency === "UYU" ? null : offer.amount && offer.amount >= 8000 && offer.amount <= 20000000 ? offer.amount : salePrice || usdIn(priceText) || usdIn(text);
  const copy = `${features.barrio || ""} ${str(address?.addressLocality) || ""} ${name} ${text}`;
  const located = placeFromCopy(name) || placeFromCopy(`${copy} ${bodyText.slice(0, 6000)}`);
  const departmentName = str(address?.addressRegion) || (located ? located.department.replace(/\b\w/g, (letter) => letter.toUpperCase()) : departmentIn(copy));
  const department = departmentName;
  const barrio = barrioLabel(features.barrio || null, department);
  const knownBarrio = barrio ? lookupPlace(department, barrio) : null;
  const neighborhood = knownBarrio?.name || barrio || (located && !BROAD.has(located.slug) ? located.name : located?.name || null);
  if (!name) return null;
  const siteTitle = decodeBasic(html.match(/<title>([^<]+)<\/title>/i)?.[1] || "").replace(/\s+/g, " ").trim();
  const item = blankMarket({
    id: pageUrl,
    source: str(seller?.name) || metaContent(html, "og:site_name") || siteTitle || new URL(pageUrl).hostname.replace(/^www\./, ""),
    url: pageUrl,
    title: name.slice(0, 140),
    price,
    area: publishedArea(node || {}, floor) ?? areaFromFeatures(features) ?? areaIn(details.tamano || details.superficie || "") ?? areaIn(text) ?? areaIn(bodyText),
    bedrooms: num(about?.numberOfBedrooms) ?? num(node?.numberOfBedrooms) ?? num(details.dormitorios) ?? num(features.dormitorios) ?? (/monoambiente/i.test(name) ? 0 : num(text.match(/(\d+)\s*dormitorio/i)?.[1])),
    bathrooms: num(about?.numberOfBathroomsTotal) ?? num(node?.numberOfBathroomsTotal) ?? num(details.banos) ?? num(features.banos) ?? num((text + " " + bodyText).match(/(\d+)\s*ba[nñ]os?/i)?.[1]),
    lat: coord(geo?.latitude),
    lng: coord(geo?.longitude),
    neighborhood,
    department,
    address: str(address?.streetAddress),
    propertyType: house ? "Casa" : "Apartamento",
    operation: /alquiler/i.test(details.status || "") || (/alquiler/i.test(`${pageUrl} ${name}`) && !/venta|comprar/i.test(`${name} ${details.status || ""}`)) ? "Alquiler" : "Venta",
    image: (node && jsonLdImage(node)) || metaContent(html, "og:image"),
    description: (str(node?.description) || metaContent(html, "description") || "").slice(0, 400) || null,
    detailOpened: true,
    advertiserName: str(seller?.name) || metaContent(html, "og:site_name") || siteTitle || null,
    advertiserProfile: pageUrl,
  });
  applyText(item, `${item.title}. ${item.description || ""}`);
  return item;
}

async function collectSubject(url: string) {
  const html = await follow(assertListing(url));
  const host = new URL(url).hostname.toLowerCase();
  const known = ALLOWED.has(host);
  let listing: Market | null;
  if (!known) listing = agencyMarket(html, url);
  else if (host.includes("gallito") || host.includes("casasweb")) listing = marketFromJsonLd(html, url);
  else if (host === "casa.mercadolibre.com.uy") listing = mercadoMarket(html, url);
  else {
    const props = pagePropsOf(html);
    const raw = props ? listingFrom(props) : null;
    listing = raw ? infoMarket(raw, url) : null;
    if (listing && host.includes("casasymas")) {
      listing.source = "Casas y Más";
      listing.url = url;
    }
  }
  if (!listing) throw new Error(known ? "No se pudieron leer los datos de la publicación." : "Se abrió la página, pero no aparece una ficha con precio y metros. Si el sitio pide captcha, no se saltea. Cargá los datos a mano.");
  if (!known && (!listing.price || !listing.department)) {
    const missing = [!listing.price ? "el precio en dólares" : null, !listing.department ? "el departamento" : null].filter(Boolean).join(", ");
    throw new Error(`Se abrió ${host}, pero no se encontró ${missing}. No se inventa. Podés cargarlo a mano.`);
  }
  if (!known && !listing.area) {
    listing.area = null;
  }
  const locationNote = applyCoast(listing);
  const neighborhood = slugify(listing.neighborhood || "");
  const department = slugify(listing.department || "");
  const kind = listing.propertyType && /\bcasa\b/i.test(listing.propertyType) ? "casas" : "apartamentos";
  return {
    subject: listing,
    plan: {
      kind,
      department,
      neighborhood: neighborhood || null,
      adjacent: NEAR[neighborhood] || [],
      primaryMaxPages: 8,
      gallitoMaxPages: 6,
      detailCap: 12,
      rent: Boolean(listing.operation && /alquiler/i.test(listing.operation)),
    },
    limitations: [
      !listing.area ? "La ficha no publica metros. Se muestran precio, lugar, dormitorios y baños. Sin superficie no se calcula mediana de USD por m²." : null,
      locationNote,
      listing.source === "Mercado Libre"
        ? "Se leyó esta ficha en la página pública de Mercado Libre. La API oficial de items respondió 403, así que no se buscan otros avisos ahí. Los comparables salen de InfoCasas, Casas y Más, Gallito y Casasweb."
        : known
          ? "En Mercado Libre no se busca el mercado: la API oficial respondió 403. Una ficha de casa.mercadolibre.com.uy sí se puede leer."
          : `Se leyó la ficha en ${host}. Los comparables se buscan después en InfoCasas, Casas y Más, Gallito y Casasweb.`,
      "InfoCasas se recorre por páginas. El tope es 8 páginas del barrio para que Gallito y Casasweb entren en la misma búsqueda.",
      "Casas y Más se lee hasta 2 páginas. Puede repetir avisos de InfoCasas. Si coinciden dirección, precio y superficie, se juntan.",
      "Gallito se pagina con ?pag=, hasta 6 páginas. De ese listado se abren hasta 12 fichas, primero las de precio más cercano.",
      "Casasweb no tiene una segunda página distinta. Se abre una sola lista y hasta 12 fichas.",
      "La búsqueda de comparables no recorre el sitio de cada inmobiliaria. Sale de InfoCasas, Casas y Más, Gallito y Casasweb.",
      "Un barrio limítrofe grande entra solo con las páginas indicadas en el plan. No se lee un mercado entero de miles de avisos.",
      "Si una característica no está en la ficha, queda como no informada. No se completa con un no.",
    ].filter((line): line is string => Boolean(line)),
  };
}
