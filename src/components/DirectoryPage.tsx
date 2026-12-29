import { useMemo, useState } from "react";
import { directorySummary, fold, readPending, type PendingAdvertiser } from "../lib/directory.ts";
import { infocasasIndex } from "../data/infocasas-index.ts";
import type { Agency } from "../data/agencies.ts";

const summary = directorySummary();

function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return <div className="text-sm text-gray-600"><span className="text-gray-400">{label}. </span>{value}</div>;
}

function Card({ item }: { item: Agency }) {
  const place = [item.officeCity, item.officeDepartment].filter(Boolean).join(", ");
  return (
    <article className="bg-white border border-gray-100 rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-[#134E4A]">{item.name}</h3>
        <span className="text-[11px] uppercase tracking-wide text-[#0D9488] shrink-0">{item.status.replace("_", " ")}</span>
      </div>
      <p className="text-sm text-gray-600 mt-2">{item.note}</p>
      <div className="mt-3 space-y-1">
        <Field label="Oficina" value={place || null} />
        <Field label="Dirección" value={item.address} />
        <Field label="Teléfono" value={item.phone} />
        <Field label="Correo" value={item.email} />
        {item.declaredPlaces.length > 0 && <Field label="Cobertura declarada" value={item.declaredPlaces.join(", ")} />}
        {item.operations.length > 0 && <Field label="Operaciones" value={item.operations.join(", ")} />}
        {item.propertyTypes.length > 0 && <Field label="Tipos" value={item.propertyTypes.join(", ")} />}
        <Field label="Avisos" value={item.listingsNote} />
      </div>
      {item.branches.length > 0 && (
        <ul className="mt-3 text-sm text-gray-600 space-y-1">
          {item.branches.map((branch) => (
            <li key={branch.name}>{branch.name}{branch.place ? ` · ${branch.place}` : ""}{branch.address ? ` · ${branch.address}` : ""}</li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-3 text-sm">
        {item.website && <a className="text-[#F97316]" href={item.website} target="_blank" rel="noreferrer">Sitio</a>}
        {item.infocasasProfile && <a className="text-[#F97316]" href={item.infocasasProfile} target="_blank" rel="noreferrer">Ficha InfoCasas</a>}
        {item.infocasasListings && <a className="text-[#F97316]" href={item.infocasasListings} target="_blank" rel="noreferrer">Avisos</a>}
      </div>
      <p className="mt-3 text-xs text-gray-400">Reputación: pendiente de verificar. Revisado {item.checkedOn}. Fuentes: {item.sources.map((source) => source.label).join(", ") || "ninguna fuente suficiente"}.</p>
    </article>
  );
}

export function DirectoryPage() {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"mapa" | "verificadas" | "pendientes" | "otras">("mapa");
  const [seen] = useState<PendingAdvertiser[]>(() => readPending());
  const q = fold(query);
  const verified = useMemo(() => summary.verified.filter((item) => !q || fold(item.name).includes(q)), [q]);
  const pending = useMemo(() => summary.pending.filter((item) => !q || fold(item.name).includes(q)), [q]);
  const other = useMemo(() => [...summary.aside, ...summary.discarded].filter((item) => !q || fold(item.name).includes(q)), [q]);
  const indexHits = useMemo(() => (q.length < 3 ? [] : infocasasIndex.filter((item) => fold(item.name).includes(q)).slice(0, 40)), [q]);
  const withOffice = summary.byDepartment.filter((row) => row.office.length > 0).length;

  return (
    <main className="bg-[#F4F6F8] min-h-screen">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-[#134E4A]">Directorio de inmobiliarias</h1>
        <p className="mt-3 text-gray-600 max-w-3xl">
          Sirve para reconocer al anunciante y ver qué zona declara cubrir. No filtra las propiedades y no cambia la estimación.
          El 28 de diciembre de 2026 la página pública de InfoCasas traía {summary.indexSize} fichas, y al releerla seguían siendo las mismas. No es el padrón completo: Varen Group tiene avisos ahí y no estaba en esa lista. De esas fichas, solo se asignó departamento cuando la dirección nombra la localidad. Una calle llamada Artigas, Rivera o Florida no alcanza.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
          <div className="bg-white rounded-2xl p-4"><div className="text-2xl font-bold text-[#134E4A]">{summary.verified.length}</div><div className="text-xs text-gray-500">Verificadas</div></div>
          <div className="bg-white rounded-2xl p-4"><div className="text-2xl font-bold text-[#134E4A]">{summary.pending.length}</div><div className="text-xs text-gray-500">Pendientes</div></div>
          <div className="bg-white rounded-2xl p-4"><div className="text-2xl font-bold text-[#134E4A]">{withOffice} / 19</div><div className="text-xs text-gray-500">Departamentos con oficina verificada</div></div>
          <div className="bg-white rounded-2xl p-4"><div className="text-2xl font-bold text-[#134E4A]">0</div><div className="text-xs text-gray-500">Calificaciones de Google</div></div>
        </div>
        <p className="mt-4 text-sm text-gray-500">Paso de los Toros figura en Tacuarembó, no en Durazno. Reputación: sin API de Google, todo queda pendiente.</p>

        <div className="flex flex-wrap gap-2 mt-6">
          {([["mapa", "Cobertura"], ["verificadas", "Verificadas"], ["pendientes", "Pendientes"], ["otras", "No fusionadas"]] as const).map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} className={`px-4 py-2 rounded-full text-sm ${tab === id ? "bg-[#134E4A] text-white" : "bg-white text-[#134E4A]"}`}>{label}</button>
          ))}
        </div>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre" className="mt-4 w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm" />

        {tab === "mapa" && (
          <div className="grid md:grid-cols-2 gap-3 mt-4">
            {summary.byDepartment.map((row) => (
              <section key={row.name} className="bg-white rounded-2xl p-4 border border-gray-100">
                <h2 className="font-semibold text-[#134E4A]">{row.name}</h2>
                <p className="text-xs text-gray-400 mt-1">Localidades: {row.cities.join(", ")}</p>
                {row.office.length === 0 && row.declared.length === 0 && <p className="text-sm text-gray-500 mt-2">Sin inmobiliaria verificada en esta revisión.</p>}
                {row.office.length > 0 && <p className="text-sm mt-2"><span className="text-gray-400">Oficina. </span>{row.office.map((item) => item.name).join(", ")}</p>}
                {row.declared.length > 0 && <p className="text-sm mt-1"><span className="text-gray-400">Solo la declaran, sin oficina acá. </span>{row.declared.map((item) => item.name).join(", ")}</p>}
              </section>
            ))}
          </div>
        )}
        {tab === "verificadas" && <div className="grid gap-3 mt-4">{verified.map((item) => <Card key={item.id} item={item} />)}</div>}
        {tab === "pendientes" && (
          <div className="grid gap-3 mt-4">
            {seen.length > 0 && (
              <section className="bg-white rounded-2xl p-4 border border-amber-100">
                <h2 className="font-semibold text-[#134E4A]">Vistas en un análisis, todavía sin verificar</h2>
                <ul className="mt-2 text-sm text-gray-600 space-y-1">
                  {seen.map((item) => <li key={item.name}>{item.name} · {item.seenOn}</li>)}
                </ul>
              </section>
            )}
            {pending.map((item) => <Card key={item.id} item={item} />)}
          </div>
        )}
        {tab === "otras" && <div className="grid gap-3 mt-4">{other.map((item) => <Card key={item.id} item={item} />)}</div>}
        {q.length >= 3 && (
          <section className="mt-6">
            <h2 className="font-semibold text-[#134E4A]">Índice InfoCasas, sin departamento</h2>
            <p className="text-sm text-gray-500 mt-1">{indexHits.length === 40 ? "Primeras 40 coincidencias." : `${indexHits.length} coincidencias.`} La dirección es la publicada. No se convirtió en ciudad.</p>
            <ul className="mt-3 bg-white rounded-2xl divide-y divide-gray-100">
              {indexHits.map((item) => (
                <li key={item.id} className="px-4 py-3 text-sm">
                  <a className="text-[#134E4A] font-medium" href={item.profile} target="_blank" rel="noreferrer">{item.name}</a>
                  <div className="text-gray-500">{item.address || "Sin dirección en el directorio"}</div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
