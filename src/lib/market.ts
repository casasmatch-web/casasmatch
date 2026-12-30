export type Tri = true | false | null;

export function httpsUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, "https://www.casasmatch.store");
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export type Listing = {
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
  garage: Tri;
  elevator: Tri;
  balcony: Tri;
  terrace: Tri;
  balconyOrTerrace: Tri;
  patio: Tri;
  barbecue: Tri;
  pool: Tri;
  gym: Tri;
  laundry: Tri;
  ac: Tri;
  heating: Tri;
  living: Tri;
  serviceRoom: Tri;
  expenses: number | null;
  floor: number | null;
  disposition: "frente" | "contrafrente" | "interior" | null;
  loan: Tri;
  rented: Tri;
  needsReform: Tri;
  neighborhood: string | null;
  balneario?: string | null;
  street?: string | null;
  department: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  image: string | null;
  propertyType: string | null;
  operation: string | null;
  description: string | null;
  detailOpened: boolean;
  advertiserName?: string | null;
  advertiserProfile?: string | null;
  alsoOn?: { source: string; url: string }[];
  possibleDuplicate?: boolean;
  seenAt?: string | null;
  reviewMatch?: boolean;
  listedAsDepartment?: boolean;
};

export type Coverage = {
  portal: string;
  location: string;
  announced: number | null;
  pagesConsulted: number;
  pagesAnnounced: number | null;
  found: number;
  opened: number;
  errors: string[];
  pending: string | null;
  consultedAt?: string | null;
};

export type Classified = Listing & {
  group: 1 | 2 | 3 | 4;
  distanceKm: number | null;
  reason: string;
};

export type Valuation = {
  available: boolean;
  reason: string;
  sampleSize: number;
  estimatedUsd: number | null;
  medianUsdPerM2: number | null;
  subjectVsEstimatePct: number | null;
  uncertainty: "alta" | "media";
};

function haversine(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function fold(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function samePlace(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const x = fold(a);
  const y = fold(b);
  return x === y || x.includes(y) || y.includes(x);
}

function inDepartmentList(subject: Listing, item: Listing): boolean {
  if (!item.listedAsDepartment || !subject.department) return false;
  if (!item.neighborhood) return true;
  return samePlace(item.neighborhood, subject.department);
}

function addressKey(address: string | null): string | null {
  if (!address) return null;
  const clean = fold(address).replace(/[^a-z0-9\s]/g, " ");
  const match = clean.match(/([a-z][a-z\s]{2,40}?)\s+(\d{2,5})\b/);
  if (!match) return null;
  return `${match[1].replace(/\s+/g, " ").trim()} ${match[2]}`;
}

function close(a: number | null, b: number | null, ratio: number): boolean {
  if (a == null || b == null || a <= 0 || b <= 0) return false;
  const r = a / b;
  return r >= 1 - ratio && r <= 1 + ratio;
}

function titleKey(title: string | null): string {
  return fold(title || "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

const PLACE_STOP = new Set("venta alquiler casa casas apartamento apartamentos departamento departamentos con sin amplio amplia terreno terrenos en un una uno de del la el los las y o a al por para sobre dormitorio dormitorios dorm bano banos garage garaje cochera cocheras patio jardin padron padrones proximo proxima reciclar usd metros metro".split(" "));

export function slugify(name: string): string {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function placeCandidates(title: string): string[] {
  const words = fold(title).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  const phrases: string[] = [];
  let current: string[] = [];
  const flush = () => {
    const phrase = current.join(" ");
    if (phrase.length >= 5) phrases.push(phrase);
    current = [];
  };
  for (const word of words) {
    if (PLACE_STOP.has(word) || /^\d+$/.test(word)) flush();
    else current.push(word);
  }
  flush();
  return [...new Set(phrases)].sort((left, right) => right.length - left.length).slice(0, 3);
}

export function sameListing(a: Listing, b: Listing): boolean {
  if (a.bedrooms != null && b.bedrooms != null && a.bedrooms !== b.bedrooms) return false;
  if (a.bathrooms != null && b.bathrooms != null && a.bathrooms !== b.bathrooms) return false;
  if (a.neighborhood && b.neighborhood && !samePlace(a.neighborhood, b.neighborhood)) return false;
  const left = titleKey(a.title);
  const right = titleKey(b.title);
  if (left.length >= 24 && left === right) {
    const priced = a.price != null && b.price != null && close(a.price, b.price, 0.08);
    const sized = a.area != null && b.area != null && close(a.area, b.area, 0.08);
    if (a.price != null && b.price != null && !priced) return false;
    if (a.area != null && b.area != null && !sized) return false;
    return priced || sized;
  }
  const key = addressKey(a.address);
  return Boolean(
    key &&
    key === addressKey(b.address) &&
    close(a.price, b.price, 0.01) &&
    close(a.area, b.area, 0.01) &&
    a.bedrooms === b.bedrooms &&
    a.bathrooms != null &&
    b.bathrooms != null &&
    a.bathrooms === b.bathrooms,
  );
}

export function dedupe(listings: Listing[]): Listing[] {
  const byUrl = new Map<string, Listing>();
  for (const item of listings) {
    const key = item.url.split("?")[0];
    const prev = byUrl.get(key);
    if (!prev || (item.detailOpened && !prev.detailOpened)) byUrl.set(key, { ...item, alsoOn: prev?.alsoOn });
  }
  const items = [...byUrl.values()];
  const merged: Listing[] = [];
  for (const item of items) {
    const twin = merged.find((other) => other.source !== item.source && sameListing(other, item));
    if (twin) {
      twin.alsoOn = [...(twin.alsoOn || []), { source: item.source, url: item.url }];
      continue;
    }
    merged.push({ ...item });
  }
  for (let i = 0; i < merged.length; i += 1) {
    for (let j = i + 1; j < merged.length; j += 1) {
      const a = merged[i];
      const b = merged[j];
      if (a.source === b.source) continue;
      if (a.lat == null || b.lat == null || a.lng == null || b.lng == null) continue;
      const km = haversine(a.lat, a.lng, b.lat, b.lng);
      if (km < 0.08 && close(a.price, b.price, 0.03) && close(a.area, b.area, 0.03) && a.bedrooms === b.bedrooms) {
        a.possibleDuplicate = true;
        b.possibleDuplicate = true;
      }
    }
  }
  return merged;
}

function distanceOf(subject: Listing, item: Listing): number | null {
  if (subject.lat == null || subject.lng == null || item.lat == null || item.lng == null) return null;
  if (Math.abs(item.lat) < 30 || Math.abs(item.lng) < 50) return null;
  return Math.round(haversine(subject.lat, subject.lng, item.lat, item.lng) * 10) / 10;
}

export function classify(subject: Listing, listings: Listing[]): Classified[] {
  const unique = dedupe(listings.filter((item) => item.url.split("?")[0] !== subject.url.split("?")[0] && item.id !== subject.id && !sameListing(subject, item)));
  return unique.map((item) => {
    const distanceKm = distanceOf(subject, item);
    const typeOk = !subject.propertyType || !item.propertyType || fold(subject.propertyType) === fold(item.propertyType);
    const rent = item.operation && /alquiler/i.test(item.operation);
    if (rent || !typeOk) {
      return { ...item, group: 4 as const, distanceKm, reason: rent ? "Es un alquiler, no una venta." : "Es otro tipo de inmueble." };
    }
    if (!item.price || item.price < 8000) {
      return { ...item, group: 4 as const, distanceKm, reason: "No tiene un precio en dólares utilizable." };
    }
    const dept = inDepartmentList(subject, item) && !samePlace(subject.neighborhood, item.neighborhood);
    const where = dept ? `El portal la publica en ${item.neighborhood || subject.department}, porque ${subject.neighborhood} no tiene página propia. ` : "";
    const far = distanceKm != null && distanceKm > 8;
    if (far && !dept) {
      return { ...item, group: 4 as const, distanceKm, reason: `Está a ${distanceKm} km. Queda fuera de la zona.` };
    }
    const bedsOk = subject.bedrooms == null || item.bedrooms == null || item.bedrooms === subject.bedrooms;
    const bedsClose = subject.bedrooms == null || item.bedrooms == null || Math.abs(item.bedrooms - subject.bedrooms) <= 1;
    const areaRatio = subject.area && item.area ? item.area / subject.area : null;
    const priceRatio = subject.price ? item.price / subject.price : null;
    const local = samePlace(subject.neighborhood, item.neighborhood);
    const sameHood = local || dept;
    const near = local || (distanceKm != null && distanceKm <= 1);
    const within3 = local || (distanceKm != null && distanceKm <= 3);
    const dispositionClash = subject.disposition && item.disposition && subject.disposition !== item.disposition;
    const very =
      bedsOk &&
      !dispositionClash &&
      areaRatio != null &&
      areaRatio >= 0.8 &&
      areaRatio <= 1.25 &&
      priceRatio != null &&
      priceRatio >= 0.75 &&
      priceRatio <= 1.25 &&
      near &&
      !dept &&
      (distanceKm == null || distanceKm <= 3);
    if (very) {
      return { ...item, group: 1 as const, distanceKm, reason: dept ? `${where}Mismo tipo, metros semejantes y precio dentro de ±25%.` : "Mismo tipo, zona inmediata, metros semejantes y precio dentro de ±25%." };
    }
    const useful =
      bedsClose &&
      item.area != null &&
      areaRatio != null &&
      areaRatio >= 0.6 &&
      areaRatio <= 1.6 &&
      priceRatio != null &&
      priceRatio >= 0.55 &&
      priceRatio <= 2 &&
      (within3 || dept) &&
      (distanceKm == null || distanceKm <= 3 || dept);
    if (useful) {
      const bits = [];
      if (!bedsOk && item.bedrooms != null) bits.push(`${item.bedrooms} dormitorios`);
      if (priceRatio != null && (priceRatio < 0.75 || priceRatio > 1.25)) bits.push("precio fuera de ±25%");
      if (areaRatio != null && (areaRatio < 0.8 || areaRatio > 1.25)) bits.push("metros distintos");
      if (dispositionClash) bits.push(`disposición ${item.disposition}`);
      return {
        ...item,
        group: 2 as const,
        distanceKm,
        reason: dept
          ? `${where}${bits.length ? `Diferencias: ${bits.join(", ")}.` : "Diferencias moderadas."}${distanceKm != null && distanceKm > 3 ? ` Está a ${distanceKm} km: es de lo más cercano que hay publicado.` : ""}`
          : bits.length ? `Útil para ver el mercado, con diferencias: ${bits.join(", ")}.` : "Zona cercana y diferencias moderadas.",
      };
    }
    const reference = sameHood || (distanceKm != null && distanceKm <= 5);
    if (reference) {
      return { ...item, group: 3 as const, distanceKm, reason: dept ? `${where}${distanceKm != null ? `Está a ${distanceKm} km. ` : ""}Es de lo más cercano publicado en el departamento.${item.area ? " El precio o los metros se alejan para valuar." : " La ficha no trae metros, así que no entra en la mediana."}` : item.area ? "Misma zona, pero el precio o los metros se alejan demasiado para valuar." : "Hay precio, pero la ficha no trae metros. Sirve como referencia, no para valuar." };
    }
    return { ...item, group: 4 as const, distanceKm, reason: item.neighborhood && !sameHood ? "Es de otro barrio y no quedó dentro de 5 km." : "No alcanza la zona ni los datos para compararla." };
  });
}

export function markReview(items: Classified[]): Classified[] {
  return items.map((item) => {
    const weak = items.some((other) =>
      other !== item &&
      other.source !== item.source &&
      titleKey(other.title) !== titleKey(item.title) &&
      other.bedrooms != null &&
      item.bedrooms != null &&
      other.bedrooms === item.bedrooms &&
      other.bathrooms != null &&
      item.bathrooms != null &&
      other.bathrooms === item.bathrooms &&
      samePlace(other.neighborhood, item.neighborhood) &&
      close(other.price, item.price, 0.03) &&
      close(other.area, item.area, 0.03));
    return weak ? { ...item, reviewMatch: true } : item;
  });
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function valuate(subject: Listing, items: Classified[]): Valuation {
  const group = items.filter((item) => item.group === 1);
  const sample: Classified[] = [];
  for (const item of group) {
    const clone = item.possibleDuplicate && sample.some((prev) =>
      prev.possibleDuplicate && prev.price === item.price && prev.area === item.area && prev.source !== item.source);
    if (!clone && item.price && item.area) sample.push(item);
  }
  const perM2 = sample.map((item) => item.price! / item.area!);
  const mid = median(perM2);
  const enough = sample.length >= 3 && mid != null && subject.area != null;
  const estimated = enough ? Math.round(mid! * subject.area!) : null;
  const vs = estimated && subject.price ? Math.round(((subject.price - estimated) / estimated) * 100) : null;
  return {
    available: Boolean(enough),
    reason: enough
      ? "Mediana de USD/m² de los muy similares, por los metros de esta ficha. Los útiles y las referencias no entran en el número. No es un precio de cierre ni un ajuste por garaje o ascensor."
      : "Hay menos de 3 muy similares. No se estima un valor para no mezclar referencias de otro precio.",
    sampleSize: sample.length,
    estimatedUsd: estimated,
    medianUsdPerM2: mid ? Math.round(mid) : null,
    subjectVsEstimatePct: vs,
    uncertainty: sample.length >= 6 && sample.every((item) => item.distanceKm != null) ? "media" : "alta",
  };
}

export function radiusCounts(subject: Listing, items: Classified[]) {
  const usable = items.filter((item) => item.group !== 4);
  const hood = usable.filter((item) => samePlace(subject.neighborhood, item.neighborhood)).length;
  const within = (km: number) => usable.filter((item) => item.distanceKm != null && item.distanceKm <= km).length;
  const noGps = usable.filter((item) => item.distanceKm == null).length;
  return { hood, km1: within(1), km2: within(2), km3: within(3), noGps };
}

export type Diff = { label: string; text: string };

function money(value: number) {
  return `USD ${value.toLocaleString("es-UY")}`;
}

function triText(value: Tri) {
  if (value == null) return "No informado";
  return value ? "Sí" : "No";
}

export function differences(subject: Listing, item: Classified): Diff[] {
  const diffs: Diff[] = [];
  if (subject.price != null && item.price != null && item.price !== subject.price) {
    const delta = item.price - subject.price;
    diffs.push({ label: "Precio", text: `${delta > 0 ? money(delta) + " más" : money(Math.abs(delta)) + " menos"}` });
  }
  if (subject.area != null && item.area != null && item.area !== subject.area) {
    const delta = Math.round((item.area - subject.area) * 10) / 10;
    diffs.push({ label: "Metros", text: `${delta > 0 ? delta + " m² más" : Math.abs(delta) + " m² menos"}` });
  }
  if (item.distanceKm != null) diffs.push({ label: "Distancia", text: `${item.distanceKm} km` });
  const flags: [string, Tri, Tri][] = [
    ["Garaje", subject.garage, item.garage],
    ["Ascensor", subject.elevator, item.elevator],
    ["Balcón", subject.balcony, item.balcony],
    ["Terraza", subject.terrace, item.terrace],
    ["Patio", subject.patio, item.patio],
    ["Parrillero", subject.barbecue, item.barbecue],
  ];
  for (const [label, a, b] of flags) {
    if (a == null || b == null || a === b) continue;
    diffs.push({ label, text: b ? "Tiene" : "No tiene" });
  }
  if (subject.disposition && item.disposition && subject.disposition !== item.disposition) {
    diffs.push({ label: "Disposición", text: item.disposition });
  }
  if (subject.needsReform != null && item.needsReform != null && subject.needsReform !== item.needsReform) {
    diffs.push({ label: "Estado", text: item.needsReform ? "Necesita reformas" : "No pide reformas en el texto" });
  }
  return diffs;
}

export function cell(subject: Listing, item: Listing | null, key: keyof Listing): { text: string; changed: boolean } {
  const format = (listing: Listing | null) => {
    if (!listing) return "—";
    const value = listing[key];
    if (key === "price") return typeof value === "number" ? money(value) : "No informado";
    if (key === "expenses") return typeof value === "number" ? `${value.toLocaleString("es-UY")}` : "No informado";
    if (key === "area" || key === "areaExterior" || key === "areaTerrain") return typeof value === "number" ? `${value} m²` : "No informado";
    if (key === "floor") return value === 0 ? "Planta baja" : typeof value === "number" ? `Piso ${value}` : "No informado";
    if (typeof value === "boolean") return value ? "Sí" : "No";
    if (value == null || value === "") return "No informado";
    return String(value);
  };
  const text = format(item);
  const changed = Boolean(item && format(subject) !== "No informado" && text !== "No informado" && format(subject) !== text);
  return { text, changed };
}

export { triText };
