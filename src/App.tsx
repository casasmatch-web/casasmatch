import { useState } from 'react';
import { Header, type ActiveView } from './components/Header.tsx';
import { HeroAnalyzer } from './components/HeroAnalyzer.tsx';
import { Link2, Home, CheckCircle, ChevronDown, MapPin, TrendingUp, AlertTriangle } from 'lucide-react';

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

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const handleAnalyze = async (url: string) => {
    setAnalyzing(true);
    setResult(null);
    setError(null);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo analizar el link');
      } else {
        setResult(data);
        setTimeout(() => {
          document.getElementById('resultado')?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      }
    } catch {
      setError('Error de conexión. Probá de nuevo.');
    } finally {
      setAnalyzing(false);
    }
  };

  const faqs = [
    { q: '¿CasasMatch es un servicio gratuito?', a: 'Sí. El análisis básico de un link es gratuito y no requiere registro.' },
    { q: '¿Con qué sitios funciona?', a: 'Está preparado para links de InfoCasas y Mercado Libre Uruguay.' },
    { q: '¿Qué datos guardan de mí?', a: 'Si no te registrás, no guardamos datos personales. Solo procesamos el link que pegás.' },
    { q: '¿El análisis es una tasación oficial?', a: 'No. Es una estimación comparativa basada en datos de mercado públicos. No constituye una tasación formal.' },
    { q: '¿Cumplen con las leyes de Uruguay?', a: 'Sí. Operamos bajo la Ley N° 18.331 de Protección de Datos Personales de Uruguay.' },
  ];

  return (
    <div className="min-h-screen bg-white" id="top">
      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        onStartAnalyze={() => document.getElementById('analyzer')?.scrollIntoView({ behavior: 'smooth' })}
      />

      <HeroAnalyzer onAnalyzeUrl={handleAnalyze} analyzing={analyzing} />

      {error && (
        <div className="max-w-3xl mx-auto px-6 mt-4">
          <div className="bg-red-50 text-red-700 p-4 rounded-xl text-sm">{error}</div>
        </div>
      )}

      {result && (
        <section id="resultado" className="bg-[#FAFBFC] py-12 border-t border-gray-100">
          <div className="max-w-3xl mx-auto px-6">
            <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
              <div className="flex gap-4 mb-4">
                {result.image && (
                  <img src={result.image} alt="Propiedad" className="w-28 h-20 object-cover rounded-lg flex-shrink-0" />
                )}
                <div className="flex-1 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-[#134E4A]">{result.title}</h2>
                    <p className="text-sm text-gray-500 flex items-center gap-1 mt-1"><MapPin className="w-4 h-4" /> {result.neighborhood}</p>
                  </div>
                  <div className={`text-2xl font-bold ${result.verdict === 'caro' ? 'text-red-500' : result.verdict === 'barato' ? 'text-green-600' : 'text-[#0D9488]'}`}>
                    {result.score}/100
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-gray-50 rounded-xl p-3 text-center">
                  <div className="text-xs text-gray-500">Precio</div>
                  <div className="font-semibold text-[#134E4A]">{result.price ? `USD ${result.price.toLocaleString()}` : '-'}</div>
                </div>
                <div className="bg-gray-50 rounded-xl p-3 text-center">
                  <div className="text-xs text-gray-500">m²</div>
                  <div className="font-semibold text-[#134E4A]">{result.area ?? '-'}</div>
                </div>
                <div className="bg-gray-50 rounded-xl p-3 text-center">
                  <div className="text-xs text-gray-500">USD/m²</div>
                  <div className="font-semibold text-[#134E4A]">{result.pricePerM2 ? result.pricePerM2.toLocaleString() : '-'}</div>
                </div>
                <div className="bg-gray-50 rounded-xl p-3 text-center">
                  <div className="text-xs text-gray-500">Promedio zona</div>
                  <div className="font-semibold text-[#134E4A]">{result.zoneAvg.toLocaleString()}</div>
                </div>
              </div>

              <div className={`flex items-center gap-2 p-3 rounded-xl mb-6 ${result.verdict === 'caro' ? 'bg-red-50 text-red-700' : result.verdict === 'barato' ? 'bg-green-50 text-green-700' : 'bg-teal-50 text-teal-700'}`}>
                {result.verdict === 'caro' ? <AlertTriangle className="w-5 h-5" /> : <TrendingUp className="w-5 h-5" />}
                <span className="font-medium">
                  {result.verdict === 'caro' && 'Precio por encima del promedio de la zona'}
                  {result.verdict === 'justo' && 'Precio en línea con el mercado'}
                  {result.verdict === 'barato' && 'Precio por debajo del promedio (buena oportunidad)'}
                </span>
              </div>

              {result.comparables && result.comparables.length > 0 && (
                <div>
                  <h3 className="font-semibold text-[#134E4A] mb-3">Propiedades similares en la zona</h3>
                  <div className="space-y-2">
                    {result.comparables.map((c, i) => (
                      <div key={i} className="flex justify-between items-center bg-gray-50 rounded-lg px-4 py-3 text-sm">
                        <span className="text-gray-700">{c.title}</span>
                        <span className="font-medium text-[#134E4A]">USD {c.price.toLocaleString()} · {c.area} m² · {c.pricePerM2}/m²</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <p className="mt-4 text-xs text-gray-400">
                Datos extraídos de {result.source || 'el aviso'}. Comparables ilustrativos.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Cómo funciona */}
      <section id="como-funciona" className="bg-[#FAFBFC] py-16">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-[#134E4A]">Cómo funciona</h2>
            <p className="mt-2 text-gray-600">Tres pasos para saber si el precio es justo</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-white p-6 rounded-2xl border border-gray-100 text-center">
              <div className="w-14 h-14 mx-auto bg-[#F0FDFA] rounded-full flex items-center justify-center mb-4"><Link2 className="w-7 h-7 text-[#0D9488]" /></div>
              <h3 className="font-semibold text-[#134E4A] mb-2">1. Pegá el link</h3>
              <p className="text-sm text-gray-600">Copiá el enlace de un aviso de InfoCasas o Mercado Libre y pegalo en el campo de arriba.</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-gray-100 text-center">
              <div className="w-14 h-14 mx-auto bg-[#FFF7ED] rounded-full flex items-center justify-center mb-4"><Home className="w-7 h-7 text-[#F97316]" /></div>
              <h3 className="font-semibold text-[#134E4A] mb-2">2. Analizamos la zona</h3>
              <p className="text-sm text-gray-600">Buscamos propiedades similares cercanas y calculamos el valor por metro cuadrado del mercado.</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-gray-100 text-center">
              <div className="w-14 h-14 mx-auto bg-[#F0FDFA] rounded-full flex items-center justify-center mb-4"><CheckCircle className="w-7 h-7 text-[#0D9488]" /></div>
              <h3 className="font-semibold text-[#134E4A] mb-2">3. Te damos el veredicto</h3>
              <p className="text-sm text-gray-600">Te mostramos si el precio está por encima, en línea o por debajo del promedio de la zona.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Sobre nosotros */}
      <section id="sobre-nosotros" className="py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold text-[#134E4A]">Sobre nosotros</h2>
          <p className="mt-4 text-gray-600 leading-relaxed">
            CasasMatch nació en Uruguay con un objetivo simple: ayudar a las personas a tomar mejores decisiones al comprar o alquilar una propiedad.<br /><br />
            Somos un equipo uruguayo enfocado en transparencia y datos. No somos una inmobiliaria: somos una plataforma de análisis.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="bg-[#FAFBFC] py-16">
        <div className="max-w-3xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-[#134E4A] text-center mb-10">Preguntas frecuentes</h2>
          <div className="space-y-3">
            {faqs.map((item, i) => (
              <div key={i} className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex items-center justify-between px-5 py-4 text-left font-medium text-[#134E4A]">
                  {item.q}
                  <ChevronDown className={`w-5 h-5 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && <div className="px-5 pb-4 text-sm text-gray-600 leading-relaxed border-t border-gray-50 pt-3">{item.a}</div>}
              </div>
            ))}
          </div>
          <p className="mt-8 text-xs text-gray-400 text-center">
            Información elaborada conforme a la Ley N° 18.331 de Protección de Datos Personales de Uruguay.
          </p>
        </div>
      </section>

      <footer className="border-t border-gray-100 py-8 text-center text-sm text-gray-400">
        CasasMatch · Uruguay · 2026 · Análisis Inmobiliario
      </footer>
    </div>
  );
}
