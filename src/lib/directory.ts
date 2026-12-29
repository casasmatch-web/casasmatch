import { agencies, departments, type Agency } from "../data/agencies.ts";
import { infocasasIndex, type InfocasasIndexRow } from "../data/infocasas-index.ts";

const PENDING_KEY = "casasmatch.pendingAdvertisers";

export type PendingAdvertiser = {
  name: string;
  url: string;
  seenOn: string;
};

export function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function core(value: string): string {
  return fold(value)
    .replace(/\b(inmobiliaria|inmobiliarias|propiedades|bienes|raices|negocios|inmobiliarios|operadores|real|estate|group|estudio|notarial)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type AgencyMatch = {
  agency: Agency | null;
  index: InfocasasIndexRow | null;
  pending: boolean;
};

export function matchAdvertiser(name: string | null | undefined): AgencyMatch {
  const raw = fold(name || "");
  if (raw.length < 3) return { agency: null, index: null, pending: false };
  const key = core(name || "");
  const agency = agencies.find((item) => fold(item.name) === raw)
    || (key.length >= 5 ? unique(agencies, (item) => core(item.name) === key) : null);
  const index = infocasasIndex.find((item) => fold(item.name) === raw)
    || (key.length >= 5 ? unique(infocasasIndex, (item) => core(item.name) === key) : null);
  return { agency, index: agency?.infocasasProfile ? null : index, pending: !agency && !index };
}

function unique<T>(items: T[], test: (item: T) => boolean): T | null {
  const hits = items.filter(test);
  return hits.length === 1 ? hits[0] : null;
}

export function directorySummary() {
  const verified = agencies.filter((item) => item.status === "verificada");
  const pending = agencies.filter((item) => item.status === "pendiente");
  const aside = agencies.filter((item) => item.status === "no_fusionar");
  const discarded = agencies.filter((item) => item.status === "descartada");
  const byDepartment = departments.map((department) => {
    const office = verified.filter((item) => item.officeDepartment === department.name);
    const declared = verified.filter((item) => item.officeDepartment !== department.name && item.declaredPlaces.some((place) => place === department.name || department.cities.includes(place)));
    return { ...department, office, declared };
  });
  return { verified, pending, aside, discarded, byDepartment, indexSize: infocasasIndex.length };
}

export function readPending(): PendingAdvertiser[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(PENDING_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function rememberAdvertiser(name: string | null | undefined, url: string) {
  if (!name || !matchAdvertiser(name).pending) return;
  const current = readPending().filter((item) => fold(item.name) !== fold(name));
  current.unshift({ name: name.trim(), url, seenOn: new Date().toISOString().slice(0, 10) });
  localStorage.setItem(PENDING_KEY, JSON.stringify(current.slice(0, 30)));
}
