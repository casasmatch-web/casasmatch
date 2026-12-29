import { useEffect, useState, type FormEvent } from 'react';
import { Header, type ActiveView } from './components/Header.tsx';
import { HeroAnalyzer } from './components/HeroAnalyzer.tsx';
import { ResultsPage } from './components/ResultsPage.tsx';
import { DirectoryPage } from './components/DirectoryPage.tsx';
import { runSearch, runManual, type SearchState } from './lib/runSearch.ts';
import { track } from './lib/track.ts';
import { Link2, Home, CheckCircle, ChevronDown } from 'lucide-react';

import { departments } from './data/agencies.ts';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchState | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manual, setManual] = useState({ kind: 'casas', department: 'montevideo', neighborhood: '', price: '', area: '', bedrooms: '' });

  useEffect(() => {
    if (sessionStorage.getItem('cm.visit')) return;
    sessionStorage.setItem('cm.visit', '1');
    track('visit');
  }, []);

  const handleAnalyze = async (url: string) => {
    setAnalyzing(true);
    setError(null);
    setResult(null);
    try {
      await runSearch(url, (state) => {
        setResult(state);
        setActiveView((current) => {
          if (current !== 'resultado') window.scrollTo({ top: 0 });
          return 'resultado';
        });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo analizar el link');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleManual = async (event: FormEvent) => {
    event.preventDefault();
    setAnalyzing(true);
    setError(null);
    setResult(null);
    try {
      await runManual({
        kind: manual.kind === 'apartamentos' ? 'apartamentos' : 'casas',
        department: manual.department,
        neighborhood: manual.neighborhood.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        price: Number(manual.price),
        area: Number(manual.area),
        bedrooms: manual.bedrooms === '' ? null : Number(manual.bedrooms),
      }, (state) => {
        setResult(state);
        setActiveView('resultado');
        window.scrollTo({ top: 0 });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo usar la carga manual');
    } finally {
      setAnalyzing(false);
    }
  };

  const faqs = [
    { q: '¿CasasMatch es un servicio gratuito?', a: 'Sí. El análisis de un link es gratuito y no requiere registro.' },
    { q: '¿Con qué sitios funciona?', a: 'Cualquier link de una publicación en venta. Si es el sitio de una inmobiliaria, se leen el precio, los metros y el lugar que la página muestra, y con eso se buscan comparables en InfoCasas, Casas y Más, Gallito y Casasweb. Si la página no trae esos datos o pide captcha, se pueden cargar a mano. En Mercado Libre no se buscan otros avisos: su API no los entrega.' },
    { q: '¿Qué datos guardan de mí?', a: 'No hay cuenta. No guardamos el link que pegás. Si la medición está activa, se cuenta la visita y el resultado del análisis: portal, departamento, localidad y si terminó. No se guarda la dirección de la ficha.' },
    { q: '¿El análisis es una tasación oficial?', a: 'No. Si hay al menos 3 avisos comparables, mostramos una mediana. Si no alcanza la muestra, no inventamos un precio.' },
    { q: '¿Por qué hay avisos que no entran en el precio?', a: 'Primero se leen las páginas del barrio. Después se separan en muy similares, útiles y referencias. Solo los muy similares arman la mediana. El resto se puede ver, pero no cambia el número.' },
  ];

  if (activeView === 'directorio') {
    return (
      <div className="min-h-screen bg-white">
        <Header activeView={activeView} onNavigate={setActiveView} onStartAnalyze={() => { setActiveView('home'); setTimeout(() => document.getElementById('analyzer')?.scrollIntoView({ behavior: 'smooth' }), 100); }} />
        <DirectoryPage />
      </div>
    );
  }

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
          <div className="bg-red-50 text-red-700 p-4 rounded-xl text-sm">{error} No se inventan los datos que faltan.</div>
        </div>
      )}

      <div className="max-w-xl mx-auto px-6 pb-8">
        <button type="button" onClick={() => setManualOpen((open) => !open)} className="text-sm text-[#0D9488]">
          {manualOpen ? 'Cerrar carga manual' : 'Si el link no se puede leer, cargar los datos a mano'}
        </button>
        {manualOpen && (
          <form onSubmit={handleManual} className="mt-3 grid gap-2 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <select value={manual.kind} onChange={(event) => setManual({ ...manual, kind: event.target.value })} className="h-11 border border-gray-200 rounded-xl px-3">
                <option value="casas">Casa</option>
                <option value="apartamentos">Apartamento</option>
              </select>
              <select value={manual.department} onChange={(event) => setManual({ ...manual, department: event.target.value })} className="h-11 border border-gray-200 rounded-xl px-3">
                {departments.map((item) => <option key={item.name} value={item.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '-')}>{item.name}</option>)}
              </select>
            </div>
            <input value={manual.neighborhood} onChange={(event) => setManual({ ...manual, neighborhood: event.target.value })} placeholder="Barrio o ciudad, si la sabés" className="h-11 border border-gray-200 rounded-xl px-3" />
            <div className="grid grid-cols-3 gap-2">
              <input required inputMode="numeric" value={manual.price} onChange={(event) => setManual({ ...manual, price: event.target.value })} placeholder="Precio USD" className="h-11 border border-gray-200 rounded-xl px-3" />
              <input required inputMode="numeric" value={manual.area} onChange={(event) => setManual({ ...manual, area: event.target.value })} placeholder="m²" className="h-11 border border-gray-200 rounded-xl px-3" />
              <input inputMode="numeric" value={manual.bedrooms} onChange={(event) => setManual({ ...manual, bedrooms: event.target.value })} placeholder="Dorm." className="h-11 border border-gray-200 rounded-xl px-3" />
            </div>
            <button disabled={analyzing} className="h-11 bg-[#134E4A] text-white rounded-xl disabled:opacity-60">Buscar comparables con estos datos</button>
          </form>
        )}
      </div>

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
              <p className="text-sm text-gray-600">Copiá el enlace de una publicación de venta de InfoCasas, Gallito o Casasweb.</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-gray-100 text-center">
              <div className="w-14 h-14 mx-auto bg-[#FFF7ED] rounded-full flex items-center justify-center mb-4"><Home className="w-7 h-7 text-[#F97316]" /></div>
              <h3 className="font-semibold text-[#134E4A] mb-2">2. Buscamos avisos reales</h3>
              <p className="text-sm text-gray-600">Recorremos las páginas del barrio en InfoCasas, Gallito y Casasweb. Recién después separamos muy similares, útiles y referencias.</p>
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
        <nav className="flex flex-wrap justify-center gap-4 mb-3">
          <a href="/metodologia">Metodología</a>
          <a href="/preguntas">Preguntas</a>
          <a href="/como-tasar-una-propiedad">Precio de venta</a>
          <a href="/mercado-inmobiliario-uruguay">Mercado uruguayo</a>
        </nav>
        CasasMatch · Uruguay · Análisis inmobiliario
      </footer>
    </div>
  );
}
