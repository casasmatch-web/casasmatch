import { useState } from 'react';
import { Header, type ActiveView } from './components/Header.tsx';
import { HeroAnalyzer } from './components/HeroAnalyzer.tsx';
import { ResultsPage, type AnalysisResult } from './components/ResultsPage.tsx';
import { Link2, Home, CheckCircle, ChevronDown } from 'lucide-react';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const handleAnalyze = async (url: string) => {
    setAnalyzing(true);
    setError(null);
    setResult(null);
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
        setActiveView('resultado');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      setError('Error de conexión. Probá de nuevo.');
    } finally {
      setAnalyzing(false);
    }
  };

  const faqs = [
    { q: '¿CasasMatch es un servicio gratuito?', a: 'Sí. El análisis de un link es gratuito y no requiere registro.' },
    { q: '¿Con qué sitios funciona?', a: 'Por ahora solo publicaciones de venta de InfoCasas Uruguay. Mercado Libre, Gallito y Casasweb todavía no están integrados.' },
    { q: '¿Qué datos guardan de mí?', a: 'No hay registro. No guardamos una cuenta ni el link que pegás.' },
    { q: '¿El análisis es una tasación oficial?', a: 'No. Si hay al menos 3 avisos comparables, mostramos una mediana. Si no alcanza la muestra, no inventamos un precio.' },
    { q: '¿Por qué a veces no aparecen propiedades?', a: 'Solo mostramos avisos reales dentro de ±25% del precio, metros parecidos y hasta 3 km. Un aviso muy barato o muy caro respecto de la zona puede quedar sin comparables.' },
  ];

  if (activeView === 'resultado' && result) {
    return (
      <div className="min-h-screen bg-white">
        <Header
          activeView={activeView}
          onNavigate={(v) => {
            setActiveView(v);
            if (v === 'home') setResult(null);
          }}
          onStartAnalyze={() => {
            setActiveView('home');
            setResult(null);
            setTimeout(() => document.getElementById('analyzer')?.scrollIntoView({ behavior: 'smooth' }), 100);
          }}
        />
        <ResultsPage data={result} onBack={() => { setActiveView('home'); setResult(null); }} />
      </div>
    );
  }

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

      <section id="como-funciona" className="bg-[#FAFBFC] py-16">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-[#134E4A]">Cómo funciona</h2>
            <p className="mt-2 text-gray-600">Tres pasos, con los datos que publica el aviso</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-white p-6 rounded-2xl border border-gray-100 text-center">
              <div className="w-14 h-14 mx-auto bg-[#F0FDFA] rounded-full flex items-center justify-center mb-4"><Link2 className="w-7 h-7 text-[#0D9488]" /></div>
              <h3 className="font-semibold text-[#134E4A] mb-2">1. Pegá el link</h3>
              <p className="text-sm text-gray-600">Copiá el enlace de una publicación de venta de InfoCasas, de cualquier departamento.</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-gray-100 text-center">
              <div className="w-14 h-14 mx-auto bg-[#FFF7ED] rounded-full flex items-center justify-center mb-4"><Home className="w-7 h-7 text-[#F97316]" /></div>
              <h3 className="font-semibold text-[#134E4A] mb-2">2. Buscamos avisos reales</h3>
              <p className="text-sm text-gray-600">Leemos la ficha y avisos del mismo barrio, tipo y dormitorios. Precio ±25%, metros parecidos y hasta 3 km.</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-gray-100 text-center">
              <div className="w-14 h-14 mx-auto bg-[#F0FDFA] rounded-full flex items-center justify-center mb-4"><CheckCircle className="w-7 h-7 text-[#0D9488]" /></div>
              <h3 className="font-semibold text-[#134E4A] mb-2">3. Sin precios inventados</h3>
              <p className="text-sm text-gray-600">Si hay al menos 3 comparables, mostramos una mediana. Si no, lo decimos y no completamos con ejemplos.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="sobre-nosotros" className="py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold text-[#134E4A]">Sobre nosotros</h2>
          <p className="mt-4 text-gray-600 leading-relaxed">
            CasasMatch nació en Uruguay para comparar un aviso con otros avisos reales de la zona.<br /><br />
            No somos una inmobiliaria y no reemplazamos una tasación. Si la muestra no alcanza, no estimamos un valor.
          </p>
        </div>
      </section>

      <section id="faq" className="bg-[#FAFBFC] py-16">
        <div className="max-w-3xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-[#134E4A] text-center mb-10">Preguntas frecuentes</h2>
          <div className="space-y-3">
            {faqs.map((item, i) => (
              <div key={item.q} className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex items-center justify-between px-5 py-4 text-left font-medium text-[#134E4A]">
                  {item.q}
                  <ChevronDown className={`w-5 h-5 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && <div className="px-5 pb-4 text-sm text-gray-600 leading-relaxed border-t border-gray-50 pt-3">{item.a}</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-gray-100 py-8 text-center text-sm text-gray-400">
        CasasMatch · Uruguay · Análisis inmobiliario
      </footer>
    </div>
  );
}
