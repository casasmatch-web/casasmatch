import { MapPin, TrendingUp, AlertTriangle, ArrowLeft, ExternalLink, Info } from 'lucide-react';
import { PropertyMap } from './PropertyMap.tsx';

interface Comparable {
  title: string;
  price: number;
  area: number;
  pricePerM2: number;
  similarity?: number;
  url?: string;
  image?: string | null;
}

interface AnalysisResult {
  url: string;
  title: string;
  price: number | null;
  area: number | null;
  pricePerM2: number | null;
  zoneAvg: number;
  verdict: 'justo' | 'caro' | 'barato';
  score: number;
  neighborhood: string;
  image?: string | null;
  source?: string;
  comparables?: Comparable[];
}

interface Props {
  data: AnalysisResult;
  onBack: () => void;
}

// Centros aproximados de barrios de Montevideo (gratis, sin API)
const neighborhoodCenters: Record<string, [number, number]> = {
  'Malvín': [-34.895, -56.115],
  'Pocitos': [-34.908, -56.155],
  'Punta Carretas': [-34.92, -56.16],
  'Buceo': [-34.9, -56.13],
  'Cordón': [-34.90, -56.18],
  'Centro': [-34.905, -56.19],
  'Villa Colón': [-34.79, -56.18],
  'Lezica': [-34.80, -56.17],
  'Parque Rodó': [-34.915, -56.165],
  'Carrasco': [-34.88, -56.05],
  'Tres Cruces': [-34.895, -56.17],
  'default': [-34.90, -56.16],
};

export function ResultsPage({ data, onBack }: Props) {
  const result = data;
  const center = neighborhoodCenters[result.neighborhood] || neighborhoodCenters.default;

  const diff = result.pricePerM2 && result.zoneAvg
    ? Math.round(((result.pricePerM2 - result.zoneAvg) / result.zoneAvg) * 100)
    : null;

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
                <img src={result.image} alt="Propiedad" className="w-full h-72 md:h-full object-cover" />
              </div>
            )}
            <div className="p-6 md:w-3/5">
              <div className="text-sm text-[#0D9488] mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {result.neighborhood} · {result.source || 'InfoCasas'}
              </div>
              <h1 className="text-2xl font-bold text-[#134E4A] leading-tight mb-4">{result.title}</h1>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <div className="text-xs text-gray-500">Precio publicado</div>
                  <div className="text-2xl font-bold text-[#134E4A]">{result.price ? `USD ${result.price.toLocaleString()}` : '-'}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Valor por m²</div>
                  <div className="text-2xl font-bold text-[#0D9488]">{result.pricePerM2 ? `USD ${result.pricePerM2.toLocaleString()}` : '-'}</div>
                </div>
              </div>

              <div className="text-sm text-gray-600 mb-3">
                {result.area ? `${result.area} m²` : 'Superficie no detectada'} · Promedio zona: USD {result.zoneAvg.toLocaleString()}/m²
              </div>

              <div className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${result.verdict === 'caro' ? 'bg-red-50 text-red-700' : result.verdict === 'barato' ? 'bg-green-50 text-green-700' : 'bg-teal-50 text-teal-700'}`}>
                {result.verdict === 'caro' ? <AlertTriangle className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
                {result.verdict === 'caro' && 'Precio por encima del promedio de zona'}
                {result.verdict === 'justo' && 'Precio en línea con el mercado'}
                {result.verdict === 'barato' && 'Precio por debajo del promedio (buena oportunidad)'}
                <span className="ml-1 font-bold">Score {result.score}/100</span>
              </div>

              <a href={result.url} target="_blank" rel="noopener" className="mt-4 inline-flex items-center gap-1 text-sm text-[#0D9488] hover:underline">
                Ver publicación original <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Mapa gratuito */}
        <PropertyMap center={center} neighborhood={result.neighborhood} radiusKm={1} />

        <div className="bg-white rounded-2xl shadow-sm p-5 mb-6">
          <h2 className="font-semibold text-[#134E4A] mb-3 flex items-center gap-2"><Info className="w-4 h-4" /> ¿Qué significan estos números?</h2>
          <div className="grid md:grid-cols-3 gap-4 text-sm">
            <div>
              <div className="font-medium text-[#134E4A]">Score {result.score}/100</div>
              <p className="text-gray-600 mt-1">Indica qué tan atractivo es el precio comparado con el promedio de la zona. Más alto = mejor oportunidad.</p>
            </div>
            <div>
              <div className="font-medium text-[#134E4A]">USD/m²</div>
              <p className="text-gray-600 mt-1">Precio dividido por los metros. Es la forma más justa de comparar propiedades de distinto tamaño.</p>
            </div>
            <div>
              <div className="font-medium text-[#134E4A]">{diff !== null ? `${diff > 0 ? '+' : ''}${diff}% vs zona` : 'Comparación'}</div>
              <p className="text-gray-600 mt-1">Diferencia porcentual contra el promedio de la zona. Negativo = más barato que la media.</p>
            </div>
          </div>
        </div>

        {result.comparables && result.comparables.length > 0 && (
          <div>
            <h2 className="text-lg font-bold text-[#134E4A] mb-3">Propiedades cercanas en {result.neighborhood}</h2>
            <div className="space-y-3">
              {result.comparables.map((c, i) => (
                <div key={i} className="bg-white rounded-2xl shadow-sm overflow-hidden">
                  <div className="flex">
                    {c.image && (
                      <img src={c.image} alt={c.title} className="w-28 h-24 object-cover flex-shrink-0" />
                    )}
                    <div className="p-4 flex-1 flex justify-between items-start">
                      <div>
                        <div className="text-xs text-[#0D9488] mb-0.5">Similitud {c.similarity || 75}%</div>
                        <h3 className="font-semibold text-[#134E4A] text-sm">{c.title}</h3>
                        <div className="text-xs text-gray-500 mt-0.5">{c.area} m² · {c.pricePerM2.toLocaleString()} USD/m²</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#134E4A]">USD {c.price.toLocaleString()}</div>
                        {c.url && (
                          <a href={c.url} target="_blank" rel="noopener" className="text-xs text-[#0D9488] hover:underline flex items-center gap-0.5 justify-end mt-1">
                            Ver aviso <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-400">
              Avisos reales de InfoCasas en la zona. Los datos pueden variar.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
