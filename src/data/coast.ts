export type PlaceKind = "barrio" | "balneario" | "ciudad";

export type Place = {
  slug: string;
  name: string;
  department: "montevideo" | "canelones" | "maldonado";
  kind: PlaceKind;
  aliases?: string[];
};

const BROAD = new Set(["ciudad-de-la-costa", "punta-del-este", "maldonado", "canelones", "montevideo"]);

export const COAST_PLACES: Place[] = [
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
  { slug: "peninsula", name: "Península", department: "maldonado", kind: "balneario" },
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

function fold(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function slug(value: string): string {
  return fold(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const ALIASES: { key: string; place: Place }[] = [];
for (const place of COAST_PLACES) {
  const keys = new Set([place.slug.replace(/-/g, " "), fold(place.name), ...(place.aliases || []).map(fold)]);
  if (place.slug === "atlantida-sur") keys.add("atlantida");
  if (place.slug === "parque-del-plata-sur") keys.add("parque del plata");
  for (const key of keys) {
    if (key.length >= 4) ALIASES.push({ key, place });
  }
}
ALIASES.sort((a, b) => b.key.length - a.key.length);

export function isCoastDepartment(department: string | null): boolean {
  const key = slug(department || "");
  return key === "montevideo" || key === "canelones" || key === "maldonado";
}

export function lookupPlace(department: string | null, raw: string | null): Place | null {
  if (!raw) return null;
  const dept = slug(department || "");
  const key = fold(raw).replace(/-/g, " ").replace(/\s+/g, " ").trim();
  const hit = ALIASES.find((item) => item.key === key && (!dept || item.place.department === dept));
  return hit?.place ?? null;
}

export function placeInText(department: string | null, text: string): Place | null {
  const dept = slug(department || "");
  if (!isCoastDepartment(dept) || !text) return null;
  const folded = fold(text);
  let best: Place | null = null;
  let bestLength = 0;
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
    if (!best || (specific && !bestSpecific) || (specific === bestSpecific && item.key.length > bestLength)) {
      best = item.place;
      bestLength = item.key.length;
    }
  }
  return best;
}

export function streetOf(address: string | null): string | null {
  if (!address) return null;
  const first = address.split(",")[0].replace(/\s+/g, " ").trim();
  if (first.length < 4 || first.length > 90) return null;
  if (/^(montevideo|canelones|maldonado|punta del este|ciudad de la costa|uruguay)$/i.test(fold(first))) return null;
  if (!/\d|esq|esquina|ruta|rambla|avenida|av\.|calle|manzana|solar|\bkm\b/i.test(first)) return null;
  return first;
}

export function refinePlace(department: string | null, neighborhood: string | null, text: string): { place: Place | null; note: string | null } {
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
