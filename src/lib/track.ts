import type { SearchState } from "./runSearch.ts";

type Extra = Record<string, string | number | null | undefined>;

function referrerHost(): string | null {
  try {
    return document.referrer ? new URL(document.referrer).host : null;
  } catch {
    return null;
  }
}

export function track(name: string, extra: Extra = {}) {
  const payload = {
    name,
    t: Date.now(),
    path: location.pathname,
    device: window.matchMedia("(max-width: 768px)").matches ? "mobile" : "desktop",
    ref: referrerHost(),
    ...extra,
  };
  void fetch("/api/metrics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => undefined);
}

export function portalFromInput(value: string): string | null {
  try {
    const host = new URL(value).hostname;
    if (host.includes("infocasas")) return "InfoCasas";
    if (host.includes("gallito")) return "Gallito";
    if (host.includes("casasweb")) return "Casasweb";
    if (host.includes("casasymas")) return "Casas y Más";
    if (host.includes("mercadolibre")) return "Mercado Libre";
    return null;
  } catch {
    return null;
  }
}

export function trackResult(state: SearchState, ms: number, failed = false) {
  const consulted = state.report?.portals.filter((item) => item.pagesConsulted > 0) || [];
  track(failed ? "analysis_fail" : "analysis_done", {
    portal: state.subject.source,
    department: state.subject.department,
    locality: state.subject.neighborhood,
    kind: state.subject.propertyType,
    found: state.report?.found ?? null,
    physical: state.report?.unique ?? null,
    copies: state.report?.subjectCopies ?? null,
    sample: state.valuation.sampleSize,
    errors: consulted.reduce((sum, item) => sum + item.errors.length, 0),
    ms,
    advertiser: state.subject.advertiserName,
  });
}
