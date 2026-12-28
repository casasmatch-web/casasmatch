import { MapPin, TrendingUp, AlertTriangle, ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';

interface Comparable {
  title: string;
  price: number;
  area: number;
  pricePerM2: number;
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

export function ResultsPage() {
  const [result, setResult] = useState<AnalysisResult | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem('casasmatch-result');
    if (raw) {
      try { setResult(JSON.parse(raw)); } catch {}
    }
  }, []);

  if (!result) {
    return (
      <div className="min-h-screen bg-[#FAFBFC] flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">No hay análisis para mostrar.</p>
          <a href="/" className="text-[#0D9488] hover:underline">Volver al inicio</a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFBFC]">
      <header className="bg-white border-b border-gray-100 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <a href="/" className="text-gray-400 hover:text-[#134E4A]"><ArrowLeft className="w-5 h-5" /></a>
          <span className="font-semibold text-[#134E4A]">Análisis de propiedad</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {/* Propiedad analizada */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm mb-8">
          <div className="flex gap-5">
            {result.image && (
              <img src={result.image} alt="Propiedad" className="w-40 h-28 object-cover rounded-xl flex-shrink-0" />
            )}
            <div className="flex-1">
              <div className="flex justify-between items-start">
                <div>
                  <h1 className="text-2xl font-bold text-[#134E4A]">{result.title}</h1>
                  <p className="text-sm text-gray-500 flex items-center gap-1 mt-1"><MapPin className="w-4 h-4" /> {result.neighborhood}</p>
                </div>
                <div className={`text-3xl font-bold ${result.verdict === 'caro' ? 'text-red-500' : result.verdict === 'barato' ? 'text-green-600' : 'text-[#0D9488]'}`}>
                  {result.score}/100
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
                <div className="bg-gray-50 rounded-xl p-3 text-center">
                  <div className="text-xs text-gray-500">Precio</div>
                  <div className="font-semibold">{result.price ? `USD ${result.price.toLocaleString()}` : '-'}</div>
                </div>
                <div className="bg-gray-50 rounded-xl p-3 text-center">
                  <div className="text-xs text-gray-500">m²</div>
                  <div className="font-semibold">{result.area ?? '-'}</div>
                </div>
                <div className="bg-gray-50 rounded-xl p-3 text-center">
                  <div className="text-xs text-gray-500">USD/m²</div>
                  <div className="font-semibold">{result.pricePerM2?.toLocaleString() ?? '-'}</div>
                </div>
                <div className="bg-gray-50 rounded-xl p-3 text-center">
                  <div className="text-xs text-gray-500">Promedio zona</div>
                  <div className="font-semibold">{result.zoneAvg.toLocaleString()}</div>
                </div>
              </div>

              <div className={`mt-4 flex items-center gap-2 p-3 rounded-xl ${result.verdict === 'caro' ? 'bg-red-50 text-red-700' : result.verdict === 'barato' ? 'bg-green-50 text-green-700' : 'bg-teal-50 text-teal-700'}`}>
                {result.verdict === 'caro' ? <AlertTriangle className="w-5 h-5" /> : <TrendingUp className="w-5 h-5" />}
                <span className="font-medium text-sm">
                  {result.verdict === 'caro' && 'Precio por encima del promedio de la zona'}
                  {result.verdict === 'justo' && 'Precio en línea con el mercado'}
                  {result.verdict === 'barato' && 'Precio por debajo del promedio (buena oportunidad)'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Propiedades cercanas */}
        {result.comparables && result.comparables.length > 0 && (
          <div>
            <h2 className="text-xl font-bold text-[#134E4A] mb-4">Propiedades cercanas</h2>
            <div className="space-y-3">
              {result.comparables.map((c, i) => (
                <div key={i} className="bg-white border border-gray-100 rounded-xl p-4 flex justify-between items-center">
                  <div>
                    <div className="font-medium text-[#134E4A]">{c.title}</div>
                    <div className="text-sm text-gray-500 mt-0.5">{c.area} m² · {c.pricePerM2.toLocaleString()} USD/m²</div>
                  </div>
                  <div className="text-lg font-semibold text-[#134E4A]">USD {c.price.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="mt-8 text-xs text-gray-400 text-center">
          Datos extraídos de {result.source || 'el aviso'}. Comparables ilustrativos por ahora.
        </p>
      </main>
    </div>
  );
}
