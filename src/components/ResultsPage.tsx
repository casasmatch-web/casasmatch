import { useEffect, useMemo, useState } from 'react';
import { MapPin, AlertTriangle, ArrowLeft, ExternalLink, Info } from 'lucide-react';
import { PropertyMap } from './PropertyMap.tsx';
import { cell, differences, radiusCounts, triText, type Classified, type Listing } from '../lib/market.ts';
import { matchAdvertiser, rememberAdvertiser, agenciesInZone } from '../lib/directory.ts';
import type { SearchState } from '../lib/runSearch.ts';

interface Props {
  data: SearchState;
  onBack: () => void;
}

function money(value: number | null | undefined) {
  if (value == null) return '—';
  return `USD ${value.toLocaleString('es-UY')}`;
}

const GROUP_LABEL = {
  1: 'Muy similares',
  2: 'Útiles',
  3: 'Referencias',
} as const;

export function ResultsPage({ data, onBack }: Props) {
  const [group, setGroup] = useState<1 | 2 | 3>(1);
  const [radius, setRadius] = useState<1 | 2 | 3>(1);
  const subject = data.subject;
  const advertiser = matchAdvertiser(subject.advertiserName);
  const zone = agenciesInZone(subject.department, subject.neighborhood);
  const publishers = useMemo(() => {
    const map = new Map<string, { name: string; profile: string | null; count: number; urls: string[]; portals: string[] }>();
    for (const item of data.items) {
      const name = item.advertiserName?.trim();
      if (!name) continue;
      const key = name.toLocaleLowerCase('es');
      const current = map.get(key) || { name, profile: item.advertiserProfile || null, count: 0, urls: [], portals: [] };
      current.count += 1;
      if (!current.profile && item.advertiserProfile) current.profile = item.advertiserProfile;
      if (current.urls.length < 3) current.urls.push(item.url);
      if (!current.portals.includes(item.source)) current.portals.push(item.source);
      for (const extra of item.alsoOn || []) {
        if (!current.portals.includes(extra.source)) current.portals.push(extra.source);
      }
      map.set(key, current);
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [data.items]);
  useEffect(() => {
    rememberAdvertiser(subject.advertiserName, subject.advertiserProfile || subject.url);
    for (const item of publishers) {
      const match = matchAdvertiser(item.name);
      if (match.pending) rememberAdvertiser(item.name, item.profile || subject.url);
    }
  }, [subject.advertiserName, subject.advertiserProfile, subject.url, publishers]);
  const counts = useMemo(() => ({
    1: data.items.filter((item) => item.group === 1).length,
    2: data.items.filter((item) => item.group === 2).length,
    3: data.items.filter((item) => item.group === 3).length,
    4: data.items.filter((item) => item.group === 4).length,
  }), [data.items]);
  const visible = data.items
    .filter((item) => item.group === group)
    .sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
  const radii = radiusCounts(subject, data.items);
  const center = subject.lat != null && subject.lng != null ? [subject.lat, subject.lng] as [number, number] : null;
  const points = data.items
    .filter((item) => item.group !== 4 && item.lat != null && item.lng != null && Math.abs(item.lat) > 30)
    .filter((item) => item.distanceKm == null || item.distanceKm <= radius)
    .map((item) => ({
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
  const columns = [subject, ...data.items.filter((item) => item.group === 1).slice(0, 3)];
  const rows: { label: string; key: keyof Listing }[] = [
    { label: 'Precio', key: 'price' },
    { label: 'Barrio', key: 'neighborhood' },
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
        {data.progress && (
          <div className="mb-4 rounded-xl bg-[#134E4A] text-white px-4 py-3 text-sm">{data.progress}. Los grupos se actualizan con lo ya leído.</div>
        )}

        <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-6">
          <div className="md:flex">
            {subject.image && (
              <div className="md:w-2/5">
                <img src={subject.image} alt="" className="w-full h-72 md:h-full object-cover" />
              </div>
            )}
            <div className="p-6 md:w-3/5">
              <div className="text-sm text-[#0D9488] mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {subject.neighborhood || 'Barrio no publicado'}
                {subject.department ? `, ${subject.department}` : ''} · {subject.source}
              </div>
              <h1 className="text-2xl font-bold text-[#134E4A] leading-tight mb-4">{subject.title}</h1>
              <div className="mb-4 rounded-xl bg-[#F4F6F8] px-3 py-2 text-sm text-gray-600">
                {subject.advertiserName ? (
                  <>
                    <span className="text-gray-400">Anunciante. </span>{subject.advertiserName}
                    {advertiser.agency && <span> · {advertiser.agency.status === "verificada" ? "está en el directorio" : "está como pendiente en el directorio"}{advertiser.agency.officeDepartment ? `, oficina en ${advertiser.agency.officeDepartment}` : ""}. No modifica el precio.</span>}
                    {!advertiser.agency && advertiser.index && <span> · coincide con una ficha de InfoCasas sin departamento asignado. No modifica el precio.</span>}
                    {advertiser.pending && <span> · no está en el directorio. El análisis sigue igual y no se le inventan datos.</span>}
                    {subject.advertiserProfile && <> · <a className="text-[#F97316]" href={subject.advertiserProfile} target="_blank" rel="noreferrer">perfil</a></>}
                  </>
                ) : (
                  <span>La ficha no trae el nombre del anunciante. El análisis no se frena.</span>
                )}
              </div>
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
              <a href={subject.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1 text-sm text-[#0D9488] hover:underline">
                Ver publicación original <ExternalLink className="w-3.5 h-3.5" />
              </a>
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
            <div><div className="text-lg font-semibold text-[#134E4A]">{data.report.unique}</div><div className="text-gray-500">Propiedades únicas</div></div>
            <div><div className="text-lg font-semibold text-[#134E4A]">{data.report.usedInValuation}</div><div className="text-gray-500">Entran en la mediana</div></div>
          </div>
          <p className="mt-3 text-sm text-gray-600">
            Comparables de la zona: {data.report.classified}. Anunciantes distintos: {data.report.advertisers}. Verificadas en esta localidad: {data.report.verified}. Pendientes de verificar: {data.report.pendingAdvertisers}.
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

        <div className="bg-white rounded-2xl shadow-sm p-5 mb-6">
          <h2 className="font-semibold text-[#134E4A] mb-1">Inmobiliarias que operan en esta zona</h2>
          <p className="text-sm text-gray-500 mb-3">
            {subject.neighborhood || 'Sin barrio publicado'}{subject.department ? `, ${subject.department}` : ''}. Sale del directorio verificado y de los anunciantes de los avisos ya leídos. No cambia la mediana.
          </p>
          {zone.note && <p className="text-sm text-amber-800 bg-amber-50 rounded-xl px-3 py-2 mb-3">{zone.note}</p>}
          {zone.here.length > 0 && (
            <div className="space-y-3 mb-4">
              {zone.here.map(({ agency, why }) => (
                <article key={agency.id} className="border border-gray-100 rounded-xl p-3 text-sm">
                  <div className="font-medium text-[#134E4A]">{agency.name}</div>
                  <div className="text-gray-500">
                    {why === 'oficina' ? 'Oficina publicada' : 'La declara; la oficina publicada está en otro lado'}
                    {agency.officeCity ? ` · ${agency.officeCity}` : ''}{agency.officeDepartment ? `, ${agency.officeDepartment}` : ''}
                  </div>
                  {agency.address && <div className="text-gray-600">{agency.address}</div>}
                  <div className="text-gray-600">
                    {agency.phone || 'Teléfono no publicado'}{agency.website ? '' : ' · sin sitio'}
                    {agency.propertyTypes.length > 0 ? ` · ${agency.propertyTypes.slice(0, 4).join(', ')}` : ''}
                  </div>
                  <div className="text-gray-400">Reputación: {agency.reputation.note} Revisado {agency.checkedOn}.</div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    {agency.website && <a className="text-[#0D9488]" href={agency.website} target="_blank" rel="noreferrer">Sitio</a>}
                    {agency.infocasasProfile && <a className="text-[#0D9488]" href={agency.infocasasProfile} target="_blank" rel="noreferrer">InfoCasas</a>}
                    {agency.infocasasListings && <a className="text-[#0D9488]" href={agency.infocasasListings} target="_blank" rel="noreferrer">Avisos</a>}
                    {publishers.filter((item) => matchAdvertiser(item.name).agency?.id === agency.id).map((item) => (
                      <span key={item.name}>En lo leído: {item.count} avisos, en {item.portals.join(', ')}. No es el stock completo.</span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
          {zone.sameDepartment.length > 0 && (
            <p className="text-sm text-gray-500 mb-3">
              Tienen oficina en {subject.department}, no en esta localidad: {zone.sameDepartment.map((item) => item.agency.name).join(', ')}.
            </p>
          )}
          <h3 className="text-sm font-medium text-[#134E4A] mb-2">Empresas que publicaron los avisos leídos</h3>
          {publishers.length === 0 ? (
            <p className="text-sm text-gray-500">En lo leído hasta ahora no vino el nombre del anunciante. Eso no significa que no haya inmobiliarias.</p>
          ) : (
            <ul className="text-sm text-gray-600 space-y-1">
              {publishers.slice(0, 12).map((item) => {
                const match = matchAdvertiser(item.name);
                const state = match.agency?.status === 'verificada' ? `verificada el ${match.agency.checkedOn}` : match.agency || match.index ? 'en el directorio, sin esta localidad' : 'pendiente de verificar';
                return (
                  <li key={item.name}>
                    {item.name} · {item.count} {item.count === 1 ? 'aviso' : 'avisos'} en {item.portals.join(', ')} · {state}
                    {item.profile && <> · <a className="text-[#0D9488]" href={item.profile} target="_blank" rel="noreferrer">perfil</a></>}
                    {item.urls.slice(0, 1).map((url) => <a key={url} className="text-[#0D9488] ml-2" href={url} target="_blank" rel="noreferrer">un aviso</a>)}
                  </li>
                );
              })}
            </ul>
          )}
          {publishers.length > 12 && <p className="text-xs text-gray-400 mt-2">Se muestran 12 de {publishers.length}. El resto queda en esta búsqueda, no se descarta.</p>}
          <p className="text-xs text-gray-400 mt-3">Un nombre nuevo no se marca como verificado. El sitio de cada empresa no se recorre en la búsqueda.</p>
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

        <div className="flex gap-2 mb-4 overflow-x-auto">
          {([1, 2, 3] as const).map((id) => (
            <button key={id} onClick={() => setGroup(id)} className={`px-4 py-2 rounded-full text-sm whitespace-nowrap ${group === id ? 'bg-[#0D9488] text-white' : 'bg-white text-[#134E4A]'}`}>
              {GROUP_LABEL[id]} ({counts[id]})
            </button>
          ))}
        </div>

        {group === 1 && columns.length > 1 && (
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
            <div className="bg-white rounded-2xl shadow-sm p-5 text-sm text-gray-600">Todavía no hay avisos en este grupo.</div>
          )}
          {visible.slice(0, 40).map((item) => (
            <Card key={item.url} subject={subject} item={item} />
          ))}
          {visible.length > 40 && <p className="text-sm text-gray-500">Se muestran 40 de {visible.length}. El resto entra en los conteos y en el mapa.</p>}
        </div>

        {subject.description && (
          <details className="bg-white rounded-2xl shadow-sm p-5 mt-6 text-sm text-gray-600">
            <summary className="cursor-pointer font-medium text-[#134E4A]">Texto original de la ficha</summary>
            <p className="mt-3 whitespace-pre-wrap">{subject.description}</p>
          </details>
        )}
      </main>
    </div>
  );
}

function Card({ subject, item }: { subject: Listing; item: Classified }) {
  const diffs = differences(subject, item);
  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      <div className="flex">
        {item.image && <img src={item.image} alt="" className="w-28 h-28 object-cover flex-shrink-0" />}
        <div className="p-4 flex-1">
          <div className="flex justify-between gap-3">
            <div>
              <div className="text-xs text-[#0D9488]">{item.source}{item.possibleDuplicate ? ' · posible duplicado' : ''}{item.alsoOn?.length ? ` · también en ${item.alsoOn.map((link) => link.source).join(', ')}` : ''}</div>
              <h3 className="font-semibold text-[#134E4A] text-sm">{item.title}</h3>
              <div className="text-xs text-gray-500 mt-0.5">
                {item.area ? `${item.area} m²` : 'm² no informados'}
                {item.bedrooms != null ? ` · ${item.bedrooms} dorm` : ''}
                {item.distanceKm != null ? ` · ${item.distanceKm} km` : ''}
              </div>
            </div>
            <div className="text-right">
              <div className="font-bold text-[#134E4A]">{money(item.price)}</div>
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-xs text-[#0D9488] hover:underline inline-flex items-center gap-0.5">
                Ver aviso <ExternalLink className="w-3 h-3" />
              </a>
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
          {item.alsoOn?.map((link) => (
            <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" className="block text-xs text-[#0D9488] mt-1">También en {link.source}</a>
          ))}
        </div>
      </div>
    </div>
  );
}
