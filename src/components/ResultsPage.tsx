import { MapPin, AlertTriangle, ArrowLeft, ExternalLink, Info } from 'lucide-react';
import { PropertyMap } from './PropertyMap.tsx';

export interface Comparable {
  title: string;
  price: number;
  area: number;
  bedrooms?: number | null;
  pricePerM2: number;
  similarity?: number;
  url?: string;
  image?: string | null;
  lat?: number | null;
  lng?: number | null;
  distanceKm?: number | null;
  source?: string;
}

export interface AnalysisResult {
  url: string;
  title: string;
  price: number | null;
  area: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  garage?: boolean | null;
  pricePerM2: number | null;
  neighborhood: string;
  department?: string | null;
  address?: string | null;
  image?: string | null;
  source?: string;
  lat?: number | null;
  lng?: number | null;
  propertyType?: string | null;
  operation?: string | null;
  expenses?: number | null;
  expensesCurrency?: string | null;
  comparables?: Comparable[];
  discarded?: { price: number; area: number; distance: number; self: number; incomplete: number };
  received?: number;
  search?: { url: string | null; pages: number; bandLowUsd: number | null; bandHighUsd: number | null; totalInZone?: number | null };
  valuation?: {
    available: boolean;
    reason: string;
    sampleSize: number;
    estimatedUsd: number | null;
    medianUsdPerM2: number | null;
    subjectVsEstimatePct: number | null;
    uncertainty: string;
  };
  limitations?: string[];
  portals?: { id: string; status: string; note: string }[];
}

interface Props {
  data: AnalysisResult;
  onBack: () => void;
}

function money(value: number | null | undefined) {
  if (value == null) return '—';
  return `USD ${value.toLocaleString('es-UY')}`;
}

export function ResultsPage({ data, onBack }: Props) {
  const result = data;
  const center = result.lat != null && result.lng != null ? [result.lat, result.lng] as [number, number] : null;
  const valuation = result.valuation;
  const points = (result.comparables || [])
    .filter((item) => item.lat != null && item.lng != null)
    .map((item) => ({ lat: item.lat as number, lng: item.lng as number, title: item.title }));

  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <button onClick={onBack} className="text-gray-400 hover:text-[#134E4A]"><ArrowLeft className="w-5 h-5" /></button>
          <span className="font-medium text-[#134E4A]">Análisis de propiedad</span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-6">
          <div className="md:flex">
            {result.image && (
              <div className="md:w-2/5">
                <img src={result.image} alt="" className="w-full h-72 md:h-full object-cover" />
              </div>
            )}
            <div className="p-6 md:w-3/5">
              <div className="text-sm text-[#0D9488] mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {result.neighborhood}
                {result.department ? `, ${result.department}` : ''} · {result.source || 'InfoCasas'}
              </div>
              <h1 className="text-2xl font-bold text-[#134E4A] leading-tight mb-4">{result.title}</h1>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <div className="text-xs text-gray-500">Precio publicado</div>
                  <div className="text-2xl font-bold text-[#134E4A]">{money(result.price)}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Valor por m²</div>
                  <div className="text-2xl font-bold text-[#0D9488]">{result.pricePerM2 ? `USD ${result.pricePerM2.toLocaleString('es-UY')}` : '—'}</div>
                </div>
              </div>

              <div className="text-sm text-gray-600 mb-3">
                {result.propertyType || 'Propiedad'} · {result.area ? `${result.area} m²` : 'Superficie no publicada'}
                {result.bedrooms != null ? ` · ${result.bedrooms} dormitorios` : ''}
                {result.bathrooms != null ? ` · ${result.bathrooms} baños` : ''}
                {result.garage != null ? ` · garaje ${result.garage ? 'sí' : 'no'}` : ''}
              </div>
              {result.address && <p className="text-sm text-gray-500 mb-3">{result.address}</p>}

              {valuation?.available ? (
                <div className="inline-flex flex-col gap-1 px-3 py-2 rounded-lg text-sm bg-teal-50 text-teal-800">
                  <span className="font-semibold">Mediana de avisos parecidos {money(valuation.estimatedUsd)} · {money(valuation.medianUsdPerM2)}/m²</span>
                  <span>
                    {valuation.sampleSize} comparables · incertidumbre {valuation.uncertainty}
                    {valuation.subjectVsEstimatePct != null
                      ? ` · el precio está ${valuation.subjectVsEstimatePct > 0 ? 'arriba' : 'abajo'} ${Math.abs(valuation.subjectVsEstimatePct)}%`
                      : ''}
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-start gap-2 px-3 py-2 rounded-lg text-sm bg-amber-50 text-amber-800">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{valuation?.reason || 'No hay muestra suficiente para estimar un precio.'}</span>
                </div>
              )}

              <a href={result.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1 text-sm text-[#0D9488] hover:underline">
                Ver publicación original <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        <PropertyMap center={center} neighborhood={result.neighborhood} points={points} radiusKm={1} />

        <div className="bg-white rounded-2xl shadow-sm p-5 mb-6">
          <h2 className="font-semibold text-[#134E4A] mb-3 flex items-center gap-2"><Info className="w-4 h-4" /> Cómo se armó</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            {result.search?.totalInZone
              ? `En ${result.neighborhood} hay ${result.search.totalInZone.toLocaleString('es-UY')} avisos de este tipo. `
              : ''}
            {result.search?.bandLowUsd != null && result.search.bandHighUsd != null
              ? `Similares son solo los que cuestan entre ${money(result.search.bandLowUsd)} y ${money(result.search.bandHighUsd)}, tienen metros parecidos y están a menos de 3 km. `
              : ''}
            De los leídos, se descartaron {result.discarded?.price ?? 0} por precio, {result.discarded?.area ?? 0} por metros y {result.discarded?.distance ?? 0} por distancia.
          </p>
          {result.limitations && result.limitations.length > 0 && (
            <ul className="mt-3 text-xs text-gray-500 list-disc pl-4 space-y-1">
              {result.limitations.map((line) => <li key={line}>{line}</li>)}
            </ul>
          )}
          {result.portals && result.portals.length > 0 && (
            <ul className="mt-3 text-xs text-gray-500 space-y-1">
              {result.portals.map((portal) => (
                <li key={portal.id}>
                  <span className="font-medium text-[#134E4A]">{portal.id}:</span> {portal.status === 'no_integrado' ? 'no integrado. ' : ''}{portal.note}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="text-lg font-bold text-[#134E4A] mb-3">Comparables en la banda de precio</h2>
          {result.comparables && result.comparables.length > 0 ? (
            <div className="space-y-3">
              {result.comparables.map((c) => (
                <div key={c.url || c.title} className="bg-white rounded-2xl shadow-sm overflow-hidden">
                  <div className="flex">
                    {c.image && <img src={c.image} alt="" className="w-28 h-24 object-cover flex-shrink-0" />}
                    <div className="p-4 flex-1 flex justify-between items-start gap-3">
                      <div>
                        <div className="text-xs text-[#0D9488] mb-0.5">{c.source || 'InfoCasas'} · similitud {c.similarity || 0}%</div>
                        <h3 className="font-semibold text-[#134E4A] text-sm">{c.title}</h3>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {c.area} m² · {c.pricePerM2.toLocaleString('es-UY')} USD/m²
                          {c.bedrooms != null ? ` · ${c.bedrooms} dorm` : ''}
                          {c.distanceKm != null ? ` · ${c.distanceKm} km` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#134E4A]">{money(c.price)}</div>
                        {c.url && (
                          <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-xs text-[#0D9488] hover:underline flex items-center gap-0.5 justify-end mt-1">
                            Ver aviso <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm p-5 text-sm text-gray-600">
              Ningún aviso quedó dentro de precio ±25%, metros similares y 3 km. No completamos la lista con ejemplos.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
