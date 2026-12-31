import { useEffect, useMemo, useState } from 'react';
import { MapPin, AlertTriangle, ArrowLeft, ExternalLink, Info, Search } from 'lucide-react';
import { PropertyMap } from './PropertyMap.tsx';
import { cell, differences, httpsUrl, radiusCounts, triText, type Classified, type Listing } from '../lib/market.ts';
import { matchAdvertiser } from '../lib/directory.ts';
import type { SearchState } from '../lib/runSearch.ts';

interface Props {
  data: SearchState;
  onBack: () => void;
}

function money(value: number | null | undefined) {
  if (value == null) return '—';
  return `USD ${value.toLocaleString('es-UY')}`;
}

const SEARCHING = [
  'Buscando propiedades similares',
  'Comparando precio, metros y dormitorios',
  'Armando los grupos',
];

function Searching() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setStep((current) => (current + 1) % SEARCHING.length), 2400);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="mb-4 rounded-2xl bg-white border border-[#134E4A]/10 px-4 py-4 shadow-sm" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-[#0D9488]/25 motion-safe:animate-ping" />
          <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-[#134E4A] text-white">
            <MapPin className="w-4 h-4" />
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-[#134E4A]">{SEARCHING[step]}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#F4F6F8]">
            <div className="h-full w-1/3 rounded-full bg-[#0D9488] motion-safe:animate-[cm-load_1.3s_ease-in-out_infinite]" />
          </div>
        </div>
      </div>
      <style>{`@keyframes cm-load { 0% { transform: translateX(-120%); } 100% { transform: translateX(340%); } }`}</style>
    </div>
  );
}

function sameName(left?: string | null, right?: string | null) {
  const fold = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const a = fold(left || '');
  const b = fold(right || '');
  if (a.length < 4 || b.length < 4) return false;
  return a === b || (a.length >= 8 && b.includes(a)) || (b.length >= 8 && a.includes(b));
}

const GROUP_LABEL = {
  1: 'Muy similares',
  2: 'Útiles',
  3: 'Referencias',
} as const;

export function ResultsPage({ data, onBack }: Props) {
  const [group, setGroup] = useState<1 | 2 | 3 | null>(null);
  const [radius, setRadius] = useState<1 | 2 | 3>(1);
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<string | null>(null);
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [appliedMin, setAppliedMin] = useState<number | null>(null);
  const [appliedMax, setAppliedMax] = useState<number | null>(null);
  const subject = data.subject;
  const advertiser = matchAdvertiser(subject.advertiserName);
  const counts = useMemo(() => ({
    1: data.items.filter((item) => item.group === 1).length,
    2: data.items.filter((item) => item.group === 2).length,
    3: data.items.filter((item) => item.group === 3).length,
    4: data.items.filter((item) => item.group === 4).length,
  }), [data.items]);
  const selected: 1 | 2 | 3 = group ?? (counts[1] ? 1 : counts[2] ? 2 : 3);
  const sources = [...new Set(data.items.filter((item) => item.group === selected).map((item) => item.source))].sort();
  const visible = data.items
    .filter((item) => item.group === selected)
    .filter((item) => !source || item.source === source || item.alsoOn?.some((link) => link.source === source))
    .filter((item) => appliedMin == null || (item.price != null && item.price >= appliedMin))
    .filter((item) => appliedMax == null || (item.price != null && item.price <= appliedMax))
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const pageItems = visible.slice((page - 1) * pageSize, page * pageSize);
  const radii = radiusCounts(subject, data.items);
  const center = subject.lat != null && subject.lng != null ? [subject.lat, subject.lng] as [number, number] : null;
  const located = data.items.filter((item) => item.group !== 4 && item.lat != null && item.lng != null && Math.abs(item.lat) > 30);
  const inRadius = located.filter((item) => item.distanceKm == null || item.distanceKm <= radius);
  const nearest = [...located].sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999)).slice(0, 12);
  const mapped = inRadius.length ? inRadius : nearest;
  const widened = inRadius.length === 0 && nearest.length > 0;
  const points = mapped.map((item) => ({
      lat: item.lat as number,
      lng: item.lng as number,
      title: item.title,
      group: item.group as 1 | 2 | 3,
      url: item.url,
      image: item.image,
      price: item.price,
      area: item.area,
      source: item.source,
    }));
  const ownListings = subject.advertiserName
    ? data.items.filter((item) => item.group !== 4 && sameName(item.advertiserName, subject.advertiserName)).length
    : 0;
  const otherListings = data.items.filter((item) => item.group !== 4).length - ownListings;
  const gap = subject.price && data.valuation.estimatedUsd
    ? Math.round(((subject.price - data.valuation.estimatedUsd) / data.valuation.estimatedUsd) * 100)
    : null;
  const columns = [subject, ...data.items.filter((item) => item.group === 1).slice(0, 3)];
  const rows: { label: string; key: keyof Listing }[] = [
    { label: 'Precio', key: 'price' },
    { label: 'Barrio', key: 'neighborhood' },
    { label: 'Balneario', key: 'balneario' },
    { label: 'Calle', key: 'street' },
    { label: 'Superficie', key: 'area' },
    { label: 'Exterior declarado', key: 'areaExterior' },
    { label: 'Dormitorios', key: 'bedrooms' },
    { label: 'Baños', key: 'bathrooms' },
    { label: 'Garaje', key: 'garage' },
    { label: 'Ascensor', key: 'elevator' },
    { label: 'Balcón', key: 'balcony' },
    { label: 'Terraza', key: 'terrace' },
    { label: 'Patio', key: 'patio' },
    { label: 'Piso', key: 'floor' },
    { label: 'Gastos comunes', key: 'expenses' },
    { label: 'Disposición', key: 'disposition' },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <button onClick={onBack} className="text-gray-400 hover:text-[#134E4A]"><ArrowLeft className="w-5 h-5" /></button>
          <span className="font-medium text-[#134E4A]">Análisis de propiedad</span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        {data.progress && <Searching />}

        <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-6">
          <div className="md:flex">
            {httpsUrl(subject.image) && (
              <div className="md:w-2/5">
                <img src={httpsUrl(subject.image) || undefined} alt="" className="w-full h-72 md:h-full object-cover" />
              </div>
            )}
            <div className="p-6 md:w-3/5">
              <div className="text-sm text-[#0D9488] mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {subject.neighborhood || 'Barrio no publicado'}
                {subject.balneario && subject.balneario !== subject.neighborhood ? ` · ${subject.balneario}` : ''}
                {subject.department ? `, ${subject.department}` : ''} · {subject.source}
              </div>
              {subject.street && <div className="text-sm text-gray-600 mb-3">{subject.street}</div>}
              <h1 className="text-2xl font-bold text-[#134E4A] leading-tight mb-4">{subject.title}</h1>
              <div className="mb-4 rounded-xl bg-[#F4F6F8] px-3 py-2 text-sm text-gray-600">
                {subject.advertiserName ? (
                  <>
                    <span className="text-gray-400">Anunciante. </span>{subject.advertiserName}
                    {advertiser.agency && <span> · {advertiser.agency.status === "verificada" ? "está en el directorio" : "está como pendiente en el directorio"}{advertiser.agency.officeDepartment ? `, oficina en ${advertiser.agency.officeDepartment}` : ""}. No modifica el precio.</span>}
                    {!advertiser.agency && advertiser.index && <span> · coincide con una ficha de InfoCasas sin departamento asignado. No modifica el precio.</span>}
                    {advertiser.pending && <span> · no está en el directorio. El análisis sigue igual y no se le inventan datos.</span>}
                    {httpsUrl(subject.advertiserProfile) && <> · <a className="text-[#F97316]" href={httpsUrl(subject.advertiserProfile) || undefined} target="_blank" rel="noreferrer">perfil</a></>}
                  </>
                ) : (
                  <span>La ficha no trae el nombre del anunciante. El análisis no se frena.</span>
                )}
              </div>
              {subject.advertiserName && (
                <div className="mb-4 rounded-xl border border-[#0D9488]/20 px-3 py-2 text-sm text-gray-700">
                  <p className="font-medium text-[#134E4A]">Datos de esta búsqueda para {subject.advertiserName}</p>
                  <p className="mt-1">
                    {ownListings === 0
                      ? `Ningún otro aviso leído es de ${subject.advertiserName}. ${otherListings} son de otras inmobiliarias.`
                      : `${ownListings} aviso${ownListings === 1 ? '' : 's'} leído${ownListings === 1 ? '' : 's'} ${ownListings === 1 ? 'es' : 'son'} de ${subject.advertiserName}. ${otherListings} ${otherListings === 1 ? 'es de otra' : 'son de otras'}.`}
                  </p>
                  {data.valuation.available && gap != null && (
                    <p>{gap === 0 ? 'El precio publicado coincide con la mediana de muy similares.' : `El precio publicado queda ${Math.abs(gap)}% ${gap > 0 ? 'por encima' : 'por debajo'} de la mediana de muy similares.`}</p>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <div className="text-xs text-gray-500">Precio publicado</div>
                  <div className="text-2xl font-bold text-[#134E4A]">{money(subject.price)}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Valor por m²</div>
                  <div className="text-2xl font-bold text-[#0D9488]">{subject.price && subject.area ? money(Math.round(subject.price / subject.area)) : '—'}</div>
                </div>
              </div>
              <div className="text-sm text-gray-600 mb-3">
                {subject.propertyType || 'Propiedad'} · {subject.area ? `${subject.area} m²` : 'Superficie no publicada'}
                {subject.bedrooms != null ? ` · ${subject.bedrooms} dormitorios` : ''}
                {subject.bathrooms != null ? ` · ${subject.bathrooms} baños` : ''}
                {` · garaje ${triText(subject.garage).toLowerCase()}`}
                {` · ascensor ${triText(subject.elevator).toLowerCase()}`}
              </div>
              {subject.address && <p className="text-sm text-gray-500 mb-3">{subject.address}</p>}
              {data.valuation.available ? (
                <div className="inline-flex flex-col gap-1 px-3 py-2 rounded-lg text-sm bg-teal-50 text-teal-800">
                  <span className="font-semibold">Mediana de muy similares {money(data.valuation.estimatedUsd)} · {money(data.valuation.medianUsdPerM2)}/m²</span>
                  <span>{data.valuation.sampleSize} comparables · incertidumbre {data.valuation.uncertainty}</span>
                </div>
              ) : (
                <div className="inline-flex items-start gap-2 px-3 py-2 rounded-lg text-sm bg-amber-50 text-amber-800">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{data.valuation.reason}</span>
                </div>
              )}
              {httpsUrl(subject.url) && (
                <a href={httpsUrl(subject.url) || undefined} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1 text-sm text-[#0D9488] hover:underline">
                  Ver publicación original <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {data.copies.length > 0 && (
                <p className="mt-3 text-sm text-gray-600">
                  Mismo inmueble analizado, no entra en la mediana:
                  {data.copies.map((item) => httpsUrl(item.url) && (
                    <a key={item.url} className="ml-2 text-[#0D9488]" href={httpsUrl(item.url) || undefined} target="_blank" rel="noreferrer">{item.source}</a>
                  ))}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-5 mb-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-[#134E4A] flex items-center gap-2"><Info className="w-4 h-4" /> Cobertura del mercado inmobiliario</h2>
              <p className="text-sm text-gray-500 mt-1">{data.report.levelWhy}</p>
            </div>
            <span className={`text-xs font-medium px-2 py-1 rounded-full ${data.report.level === 'amplia' ? 'bg-teal-50 text-teal-800' : data.report.level === 'parcial' ? 'bg-amber-50 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>
              {data.report.level}
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 text-sm">
            <div><div className="text-lg font-semibold text-[#134E4A]">{data.report.found}</div><div className="text-gray-500">Filas devueltas por los portales</div></div>
            <div><div className="text-lg font-semibold text-[#134E4A]">{data.report.opened}</div><div className="text-gray-500">Fichas leídas</div></div>
            <div><div className="text-lg font-semibold text-[#134E4A]">{data.report.unique}</div><div className="text-gray-500">Propiedades físicas</div></div>
            <div><div className="text-lg font-semibold text-[#134E4A]">{data.report.usedInValuation}</div><div className="text-gray-500">Entran en la mediana</div></div>
          </div>
          <p className="mt-3 text-sm text-gray-600">
            Comparables de la zona: {data.report.classified}. URLs distintas: {data.report.urls}. Publicaciones del mismo inmueble, fuera de los comparables: {data.report.subjectCopies}. Otras publicaciones repetidas: {data.report.folded - data.report.subjectCopies}. Coincidencias sin fusionar: {data.report.reviewMatches}.
            Anunciantes distintos: {data.report.advertisers}. Verificadas en esta localidad: {data.report.verified}. Pendientes de verificar: {data.report.pendingAdvertisers}.
            Muy similares: {counts[1]}. Útiles: {counts[2]}. Referencias: {counts[3]}. No comparables: {counts[4]}.
          </p>
          {data.report.fresh != null && (
            <p className="mt-2 text-sm text-gray-500">
              Contra la consulta anterior de esta zona en este navegador: {data.report.fresh} links nuevos y {data.report.missing} que no volvieron a aparecer. No se marcan como dados de baja: la búsqueda tiene tope de páginas.
            </p>
          )}
          <details className="mt-3">
            <summary className="text-sm text-[#0D9488] cursor-pointer">Ver detalle de búsqueda</summary>
            <div className="mt-3 space-y-3">
              {data.report.portals.map((item) => (
                <div key={item.portal} className="text-sm text-gray-600 border-b border-gray-100 pb-3">
                  <div className="font-medium text-[#134E4A]">{item.portal} · {item.locations.join(', ')}</div>
                  <div>
                    {item.announced.length
                      ? item.announced.map((row) => `${row.location}: el portal anuncia ${row.total.toLocaleString('es-UY')}`).join('. ') + '. '
                      : 'El portal no informó un total. '}
                    Páginas leídas: {item.pagesConsulted}{item.pagesAnnounced ? ` de ${item.pagesAnnounced}` : ''}.
                    Filas devueltas: {item.found}. URLs distintas: {item.uniqueUrls}. Fichas leídas: {item.opened}.
                    Con precio o metros incompletos: {item.incomplete}. Anunciantes: {item.advertisers}.
                  </div>
                  {item.discarded.map((row) => <div key={row.reason}>No comparables: {row.count}. {row.reason}</div>)}
                  {item.pending.map((line) => <div key={line} className="text-amber-700">{line}</div>)}
                  {item.errors.map((error) => <div key={error} className="text-red-600">{error}</div>)}
                  {item.consultedAt && <div className="text-xs text-gray-400">Consulta: {new Date(item.consultedAt).toLocaleString('es-UY')}</div>}
                </div>
              ))}
            </div>
            <ul className="mt-3 text-xs text-gray-500 list-disc pl-4 space-y-1">
              {data.limitations.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </details>
        </div>

        <div className="flex flex-wrap gap-2 mb-3">
          {([1, 2, 3] as const).map((km) => (
            <button key={km} onClick={() => setRadius(km)} className={`px-3 py-1.5 rounded-full text-sm ${radius === km ? 'bg-[#134E4A] text-white' : 'bg-white text-[#134E4A]'}`}>
              {km} km
            </button>
          ))}
        </div>
        <p className="text-sm text-gray-600 mb-3">
          Mismo barrio: {radii.hood}. Hasta 1 km: {radii.km1}. Hasta 2 km: {radii.km2}. Hasta 3 km: {radii.km3}.
          {radii.noGps ? ` ${radii.noGps} avisos no tienen GPS y no entran en esos radios.` : ''}
          {widened ? ' Dentro de ese radio no hay avisos. El mapa muestra los más cercanos publicados, aunque pasen los 10 km.' : ''}
        </p>
        <PropertyMap
          center={center}
          neighborhood={subject.neighborhood || 'Sin barrio'}
          points={points}
          radiusKm={radius}
          subjectImage={subject.image}
          subjectUrl={subject.url}
          subjectTitle={subject.title}
          subjectPrice={subject.price}
          subjectArea={subject.area}
        />

        <div className="flex gap-2 mb-3 overflow-x-auto">
          {([1, 2, 3] as const).map((id) => (
            <button key={id} onClick={() => { setGroup(id); setPage(1); setSource(null); }} className={`px-4 py-2 rounded-full text-sm whitespace-nowrap ${selected === id ? 'bg-[#0D9488] text-white' : 'bg-white text-[#134E4A]'}`}>
              {GROUP_LABEL[id]} ({counts[id]})
            </button>
          ))}
        </div>
        {sources.length > 1 && (
          <div className="flex gap-2 mb-3 overflow-x-auto">
            <button onClick={() => { setSource(null); setPage(1); }} className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap ${!source ? 'bg-[#134E4A] text-white' : 'bg-white text-gray-600'}`}>Todos</button>
            {sources.map((name) => (
              <button key={name} onClick={() => { setSource(name); setPage(1); }} className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap ${source === name ? 'bg-[#134E4A] text-white' : 'bg-white text-gray-600'}`}>
                {name}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-sm text-gray-500">Precio</span>
          <input
            inputMode="numeric"
            value={priceMin}
            onChange={(event) => setPriceMin(event.target.value.replace(/[^\d]/g, ''))}
            placeholder={subject.price ? String(Math.max(0, subject.price - 30000)) : 'desde'}
            className="h-9 w-28 border border-gray-200 rounded-lg px-2 text-sm"
          />
          <span className="text-gray-400">–</span>
          <input
            inputMode="numeric"
            value={priceMax}
            onChange={(event) => setPriceMax(event.target.value.replace(/[^\d]/g, ''))}
            placeholder={subject.price ? String(subject.price + 100000) : 'hasta'}
            className="h-9 w-28 border border-gray-200 rounded-lg px-2 text-sm"
          />
          <button
            onClick={() => {
              setAppliedMin(priceMin ? Number(priceMin) : null);
              setAppliedMax(priceMax ? Number(priceMax) : null);
              setPage(1);
            }}
            className="h-9 px-3 rounded-lg bg-[#134E4A] text-white flex items-center gap-1 text-sm"
            aria-label="Filtrar por precio"
          >
            <Search className="w-4 h-4" />
          </button>
          {(appliedMin != null || appliedMax != null) && (
            <button
              onClick={() => { setPriceMin(''); setPriceMax(''); setAppliedMin(null); setAppliedMax(null); setPage(1); }}
              className="text-sm text-gray-500 underline"
            >
              Quitar
            </button>
          )}
        </div>

        {selected === 1 && columns.length > 1 && (
          <div className="bg-white rounded-2xl shadow-sm mb-6 overflow-x-auto">
            <table className="min-w-[640px] w-full text-sm">
              <thead>
                <tr className="text-left text-[#134E4A]">
                  <th className="p-3 sticky left-0 bg-white">Característica</th>
                  {columns.map((item, index) => (
                    <th key={item.url} className="p-3 font-medium">{index === 0 ? 'Original' : item.source}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key} className="border-t border-gray-100">
                    <td className="p-3 text-gray-500 sticky left-0 bg-white">{row.label}</td>
                    {columns.map((item, index) => {
                      const value = index === 0 ? { text: cell(subject, subject, row.key).text, changed: false } : cell(subject, item, row.key);
                      return (
                        <td key={`${item.url}-${row.key}`} className={`p-3 ${value.changed ? 'bg-orange-50 text-[#9A3412] font-medium' : 'text-[#134E4A]'}`}>
                          {value.text}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="space-y-3">
          {visible.length === 0 && (
            <div className="bg-white rounded-2xl shadow-sm p-5 text-sm text-gray-600">
              {counts[1] + counts[2] + counts[3] === 0
                ? 'No hay casas publicadas en esa localidad ni en el departamento.'
                : 'En este grupo no hay avisos. Las más cercanas están en otra pestaña.'}
            </div>
          )}
          {pageItems.map((item) => (
            <Card key={item.url} subject={subject} item={item} />
          ))}
          {pages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button disabled={page === 1} onClick={() => setPage(page - 1)} className="px-3 py-1.5 rounded-lg bg-white text-sm text-[#134E4A] disabled:opacity-40">Anterior</button>
              <span className="text-sm text-gray-500">Página {page} de {pages}</span>
              <button disabled={page === pages} onClick={() => setPage(page + 1)} className="px-3 py-1.5 rounded-lg bg-white text-sm text-[#134E4A] disabled:opacity-40">Siguiente</button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function Card({ subject, item }: { subject: Listing; item: Classified }) {
  const diffs = differences(subject, item);
  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      <div className="flex">
        {httpsUrl(item.image) && <img src={httpsUrl(item.image) || undefined} alt="" className="w-28 h-28 object-cover flex-shrink-0" />}
        <div className="p-4 flex-1">
          <div className="flex justify-between gap-3">
            <div>
              <div className="text-xs text-[#0D9488]">{item.source}{item.possibleDuplicate ? ' · posible duplicado' : ''}{item.alsoOn?.length ? ` · también en ${item.alsoOn.map((link) => link.source).join(', ')}` : ''}</div>
              <h3 className="font-semibold text-[#134E4A] text-sm">{item.title}</h3>
              <div className="text-xs text-gray-500 mt-0.5">
                {item.street ? `${item.street} · ` : ''}
                {item.area ? `${item.area} m²` : 'm² no informados'}
                {item.bedrooms != null ? ` · ${item.bedrooms} dorm` : ''}
                {item.distanceKm != null ? ` · ${item.distanceKm} km` : ''}
              </div>
            </div>
            <div className="text-right">
              <div className="font-bold text-[#134E4A]">{money(item.price)}</div>
              {httpsUrl(item.url) && (
                <a href={httpsUrl(item.url) || undefined} target="_blank" rel="noopener noreferrer" className="text-xs text-[#0D9488] hover:underline inline-flex items-center gap-0.5">
                  Ver aviso <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">{item.reason}</p>
          {diffs.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {diffs.map((diff) => (
                <span key={`${diff.label}-${diff.text}`} className="text-xs px-2 py-1 rounded-full bg-orange-50 text-[#9A3412]">{diff.label}: {diff.text}</span>
              ))}
            </div>
          )}
          {item.alsoOn?.map((link) => httpsUrl(link.url) && (
            <a key={link.url} href={httpsUrl(link.url) || undefined} target="_blank" rel="noopener noreferrer" className="block text-xs text-[#0D9488] mt-1">También en {link.source}</a>
          ))}
        </div>
      </div>
    </div>
  );
}
