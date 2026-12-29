import { classify, markReview, placeCandidates, sameListing, slugify, valuate, type Classified, type Coverage, type Listing } from "./market.ts";
import { marketReport, readSnapshot, writeSnapshot, zoneKey, type MarketReport } from "./coverage.ts";
import { portalFromInput, track, trackResult } from "./track.ts";

export type Plan = {
  kind: "casas" | "apartamentos";
  department: string;
  neighborhood: string | null;
  adjacent: { slug: string; name: string; maxPages: number }[];
  primaryMaxPages: number;
  gallitoMaxPages: number;
  detailCap: number;
  rent: boolean;
};

export type SearchState = {
  subject: Listing;
  items: Classified[];
  copies: Listing[];
  coverage: Coverage[];
  valuation: ReturnType<typeof valuate>;
  report: MarketReport;
  progress: string | null;
  limitations: string[];
};

type PageResult = {
  ok?: boolean;
  listings?: Listing[];
  error?: string;
  note?: string | null;
  rejected?: boolean;
  departmentFallback?: boolean;
  total?: number | null;
  lastPage?: number | null;
  hasNext?: boolean;
  announced?: number | null;
  errors?: string[];
};

async function post(body: unknown): Promise<PageResult & { subject?: Listing; plan?: Plan; limitations?: string[]; error?: string }> {
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "No se pudo consultar el sitio");
  return data;
}

function upsert(listings: Listing[], incoming: Listing[]) {
  for (const item of incoming) {
    const stamped = { ...item, seenAt: item.seenAt || new Date().toISOString() };
    const key = stamped.url.split("?")[0];
    const index = listings.findIndex((current) => current.url.split("?")[0] === key);
    if (index === -1) listings.push(stamped);
    else if (stamped.detailOpened) listings[index] = stamped;
  }
}

function rank(item: Listing, subject: Listing): number {
  let score = 0;
  if (subject.bedrooms != null && item.bedrooms != null && item.bedrooms !== subject.bedrooms) score += 40;
  if (subject.price && item.price) score += Math.abs(Math.log(item.price / subject.price)) * 20;
  else score += 8;
  return score;
}

function emit(subject: Listing, listings: Listing[], coverage: Coverage[], progress: string | null, limitations: string[]): SearchState {
  const copies: Listing[] = [];
  const seen = new Set<string>();
  for (const item of listings) {
    const url = item.url.split("?")[0];
    if (url === subject.url.split("?")[0] || seen.has(url) || !sameListing(subject, item)) continue;
    seen.add(url);
    copies.push(item);
  }
  const items = markReview(classify(subject, listings));
  const valuation = valuate(subject, items);
  const key = zoneKey(subject);
  const previousUrls = typeof localStorage === "undefined" ? null : readSnapshot(key);
  const report = marketReport({ subject, listings, items, coverage, sampleSize: valuation.sampleSize, previousUrls, copies });
  if (typeof localStorage !== "undefined" && progress == null) {
    writeSnapshot(key, listings.map((item) => item.url.split("?")[0]));
  }
  return { subject, items, copies, coverage: coverage.map((item) => ({ ...item, errors: [...item.errors] })), valuation, report, progress, limitations };
}

export async function runSearch(url: string, onUpdate: (state: SearchState) => void) {
  const started = Date.now();
  let last: SearchState | null = null;
  track("analysis_start", { portal: portalFromInput(url) });
  try {
    const start = await post({ url });
    track("extract_ok", { portal: start.subject?.source || portalFromInput(url) });
    await continueSearch(start, (state) => {
      last = state;
      onUpdate(state);
    });
    if (last) trackResult(last, Date.now() - started);
  } catch (error) {
    if (last) trackResult(last, Date.now() - started, true);
    else track("extract_fail", { portal: portalFromInput(url), ms: Date.now() - started });
    throw error;
  }
}

export async function runManual(
  input: { kind: "casas" | "apartamentos"; department: string; neighborhood: string; price: number; area: number; bedrooms: number | null },
  onUpdate: (state: SearchState) => void,
) {
  const started = Date.now();
  let last: SearchState | null = null;
  track("analysis_start", { portal: "Carga manual" });
  try {
    const start = await post({ action: "manual", ...input, neighborhood: input.neighborhood || undefined });
    track("extract_ok", { portal: "Carga manual" });
    await continueSearch(start, (state) => {
      last = state;
      onUpdate(state);
    });
    if (last) trackResult(last, Date.now() - started);
  } catch (error) {
    if (last) trackResult(last, Date.now() - started, true);
    else track("analysis_fail", { portal: "Carga manual", ms: Date.now() - started });
    throw error;
  }
}

async function localityFromTitle(subject: Listing, plan: Plan): Promise<{ slug: string; name: string; note: string; page: PageResult } | null> {
  const labeled = subject.neighborhood;
  for (const phrase of placeCandidates(subject.title)) {
    const slug = slugify(phrase);
    if (!slug || slug === plan.neighborhood || slug === plan.department) continue;
    let page: PageResult;
    try {
      page = await post({ action: "infocasas", kind: plan.kind, department: plan.department, neighborhood: slug, page: 1 });
    } catch {
      continue;
    }
    if (!page.ok || page.rejected || !(page.listings || []).length) continue;
    const names = (page.listings || []).map((item) => item.neighborhood).filter((name): name is string => Boolean(name));
    const name = names.sort((a, b) => names.filter((item) => item === b).length - names.filter((item) => item === a).length)[0];
    if (!name || slugify(name) !== slug) continue;
    return {
      slug,
      name,
      page,
      note: `Mercado Libre la ubica en ${labeled || "un nombre que InfoCasas no usa como barrio"}. Ese listado no era la localidad. El título coincide con ${name} y ahí sí hay casas en venta.`,
    };
  }
  return null;
}

async function continueSearch(
  start: PageResult & { subject?: Listing; plan?: Plan; limitations?: string[]; error?: string },
  onUpdate: (state: SearchState) => void,
) {
  if (!start.subject || !start.plan) throw new Error("No se pudo leer la publicación");
  const subject = start.subject;
  const plan = start.plan;
  const limitations = [...(start.limitations || [])];
  const listings: Listing[] = [];
  const coverage: Coverage[] = [];
  const push = (progress: string | null) => onUpdate(emit(subject, listings, coverage, progress, limitations));

  if (plan.rent || !plan.department) {
    limitations.push(plan.rent ? "Esta versión compara ventas. El aviso es de alquiler." : "La ficha no trae departamento, así que no se buscó en los portales.");
    push(null);
    return;
  }

  let place = subject.neighborhood || plan.department;
  const primary: Coverage = {
    portal: "InfoCasas",
    location: place,
    announced: null,
    pagesConsulted: 0,
    pagesAnnounced: null,
    found: 0,
    opened: 0,
    errors: [],
    pending: null,
    consultedAt: new Date().toISOString(),
  };
  coverage.push(primary);
  let lastPage = plan.primaryMaxPages;
  for (let page = 1; page <= Math.min(lastPage, plan.primaryMaxPages); page += 1) {
    push(`InfoCasas · ${place} · página ${page}${primary.pagesAnnounced ? ` de ${primary.pagesAnnounced}` : ""}`);
    let data: PageResult;
    try {
      data = await post({ action: "infocasas", kind: plan.kind, department: plan.department, neighborhood: plan.neighborhood, page });
    } catch (err) {
      primary.errors.push(err instanceof Error ? err.message : "Falló InfoCasas");
      primary.pending = `No se consultaron las páginas desde la ${page}.`;
      break;
    }
    if (!data.ok) {
      primary.errors.push(data.error || `Falló la página ${page}`);
      primary.pending = `No se consultaron las páginas desde la ${page}.`;
      break;
    }
    if (data.departmentFallback && data.note && !limitations.includes(data.note)) limitations.push(data.note);
    if (data.rejected) {
      const alternative = page === 1 ? await localityFromTitle(subject, plan) : null;
      if (!alternative) {
        primary.errors.push(data.note || "El listado no correspondía al barrio.");
        break;
      }
      plan.neighborhood = alternative.slug;
      subject.neighborhood = alternative.name;
      place = alternative.name;
      primary.location = alternative.name;
      limitations.push(alternative.note);
      data = alternative.page;
    }
    primary.pagesConsulted += 1;
    if (data.total) primary.announced = data.total;
    if (data.lastPage) {
      primary.pagesAnnounced = data.lastPage;
      lastPage = data.lastPage;
    }
    upsert(listings, data.listings || []);
    primary.found += (data.listings || []).length;
    primary.opened = primary.found;
    if (!(data.listings || []).length || (data.lastPage && page >= data.lastPage)) break;
  }
  if (primary.pagesAnnounced && primary.pagesConsulted < primary.pagesAnnounced && !primary.pending) {
    primary.pending = `Quedaron sin consultar las páginas ${primary.pagesConsulted + 1} a ${primary.pagesAnnounced}. El tope de esta búsqueda es ${plan.primaryMaxPages} páginas.`;
  }

  const mas: Coverage = {
    portal: "Casas y Más",
    location: place,
    announced: null,
    pagesConsulted: 0,
    pagesAnnounced: null,
    found: 0,
    opened: 0,
    errors: [],
    pending: null,
    consultedAt: new Date().toISOString(),
  };
  coverage.push(mas);
  for (let page = 1; page <= 2; page += 1) {
    push(`Casas y Más · ${place} · página ${page}`);
    try {
      const data = await post({ action: "casasymas", kind: plan.kind, department: plan.department, neighborhood: plan.neighborhood, page });
      if (!data.ok) {
        mas.errors.push(data.error || `Falló la página ${page}`);
        mas.pending = "No se siguió leyendo Casas y Más.";
        break;
      }
      if (data.departmentFallback && data.note && !limitations.includes(data.note)) limitations.push(data.note);
      if (data.rejected) {
        mas.errors.push(data.note || "El listado no correspondía al barrio.");
        break;
      }
      mas.pagesConsulted += 1;
      if (data.total) mas.announced = data.total;
      if (data.lastPage) mas.pagesAnnounced = data.lastPage;
      upsert(listings, data.listings || []);
      mas.found += (data.listings || []).length;
      mas.opened = mas.found;
      if (!(data.listings || []).length || (data.lastPage && page >= data.lastPage)) break;
    } catch (err) {
      mas.errors.push(err instanceof Error ? err.message : "Falló Casas y Más");
      mas.pending = "No se siguió leyendo Casas y Más.";
      break;
    }
  }
  if (mas.pagesAnnounced && mas.pagesConsulted < mas.pagesAnnounced && !mas.pending) {
    mas.pending = `Quedaron páginas sin consultar. El tope de Casas y Más es 2, para no duplicar en exceso lo que ya se lee en InfoCasas.`;
  }

  for (const hood of plan.adjacent) {
    const extra: Coverage = {
      portal: "InfoCasas",
      location: hood.name,
      announced: null,
      pagesConsulted: 0,
      pagesAnnounced: null,
      found: 0,
      opened: 0,
      errors: [],
      pending: null,
      consultedAt: new Date().toISOString(),
    };
    coverage.push(extra);
    const maxPages = Math.min(hood.maxPages || 1, 3);
    for (let page = 1; page <= maxPages; page += 1) {
      push(`InfoCasas · ${hood.name} · página ${page}`);
      try {
        const data = await post({ action: "infocasas", kind: plan.kind, department: plan.department, neighborhood: hood.slug, page });
        if (!data.ok || data.rejected) {
          extra.errors.push(data.note || data.error || "No se pudo leer el barrio limítrofe.");
          break;
        }
        extra.pagesConsulted += 1;
        extra.announced = data.total ?? extra.announced;
        extra.pagesAnnounced = data.lastPage ?? extra.pagesAnnounced;
        upsert(listings, data.listings || []);
        extra.found += (data.listings || []).length;
        extra.opened = extra.found;
        if (data.total && data.total > 800) {
          extra.pending = `Ese barrio anuncia ${data.total} avisos. Solo se leyó la primera página.`;
          break;
        }
        if (!data.lastPage || page >= data.lastPage) break;
      } catch (err) {
        extra.errors.push(err instanceof Error ? err.message : "Falló el barrio limítrofe");
        break;
      }
    }
  }

  if (plan.neighborhood) {
    const gallito: Coverage = {
      portal: "Gallito",
      location: place,
      announced: null,
      pagesConsulted: 0,
      pagesAnnounced: null,
      found: 0,
      opened: 0,
      errors: [],
      pending: null,
      consultedAt: new Date().toISOString(),
    };
    coverage.push(gallito);
    for (let page = 1; page <= plan.gallitoMaxPages; page += 1) {
      push(`Gallito · ${place} · página ${page}`);
      try {
        const data = await post({ action: "gallito", kind: plan.kind, department: plan.department, neighborhood: plan.neighborhood, page });
        if (!data.ok) {
          gallito.errors.push(data.error || `Falló la página ${page}`);
          gallito.pending = `No se consultaron las páginas desde la ${page}.`;
          break;
        }
        if (data.departmentFallback && data.note && !limitations.includes(data.note)) limitations.push(data.note);
        gallito.pagesConsulted += 1;
        upsert(listings, data.listings || []);
        gallito.found += (data.listings || []).length;
        if (data.announced) gallito.announced = (gallito.announced || 0) + data.announced;
        if (!data.hasNext || !(data.listings || []).length) break;
      } catch (err) {
        gallito.errors.push(err instanceof Error ? err.message : "Falló Gallito");
        gallito.pending = `No se consultaron las páginas desde la ${page}.`;
        break;
      }
    }
    if (gallito.pagesConsulted >= plan.gallitoMaxPages) {
      gallito.pending = `Se leyeron ${plan.gallitoMaxPages} páginas de Gallito. Si hay más, no se consultaron.`;
    }

    const casas: Coverage = {
      portal: "Casasweb",
      location: place,
      announced: null,
      pagesConsulted: 0,
      pagesAnnounced: 1,
      found: 0,
      opened: 0,
      errors: [],
      pending: "Solo hay una página distinta. El resto de fichas, por encima de 12, no se abre.",
      consultedAt: new Date().toISOString(),
    };
    coverage.push(casas);
    push(`Casasweb · ${place}`);
    try {
      const data = await post({ action: "casasweb", kind: plan.kind, department: plan.department, neighborhood: plan.neighborhood });
      if (!data.ok) casas.errors.push(data.error || "No se pudo leer Casasweb");
      else {
        if (data.departmentFallback && data.note && !limitations.includes(data.note)) limitations.push(data.note);
        casas.pagesConsulted = 1;
        casas.announced = data.announced ?? (data.listings || []).length;
        upsert(listings, data.listings || []);
        casas.found = (data.listings || []).length;
      }
    } catch (err) {
      casas.errors.push(err instanceof Error ? err.message : "Falló Casasweb");
    }

    for (const source of ["Gallito", "Casasweb"] as const) {
      const todo = listings
        .filter((item) => item.source === source && !item.detailOpened)
        .sort((a, b) => rank(a, subject) - rank(b, subject))
        .slice(0, plan.detailCap);
      const bucket = coverage.find((item) => item.portal === source);
      for (let i = 0; i < todo.length; i += 3) {
        const batch = todo.slice(i, i + 3).map((item) => item.url);
        push(`${source} · fichas ${i + 1} a ${i + batch.length}`);
        try {
          const data = await post({ action: "details", urls: batch });
          upsert(listings, data.listings || []);
          if (bucket) bucket.opened += (data.listings || []).length;
          for (const error of data.errors || []) bucket?.errors.push(error);
        } catch (err) {
          bucket?.errors.push(err instanceof Error ? err.message : `Falló una ficha de ${source}`);
        }
      }
    }
  }

  coverage.push(subject.source === "Mercado Libre" ? {
    portal: "Mercado Libre",
    location: place,
    announced: null,
    pagesConsulted: 1,
    pagesAnnounced: null,
    found: 0,
    opened: 1,
    errors: [],
    pending: "Se leyó esta publicación. No se buscaron otros avisos: la API oficial respondió 403.",
    consultedAt: new Date().toISOString(),
  } : {
    portal: "Mercado Libre",
    location: place,
    announced: null,
    pagesConsulted: 0,
    pagesAnnounced: null,
    found: 0,
    opened: 0,
    errors: [],
    pending: "No se consultó el listado. La API oficial respondió 403.",
    consultedAt: null,
  });
  push(null);
}
