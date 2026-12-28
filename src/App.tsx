import { useState } from 'react';
import { Header, type ActiveView } from './components/Header.tsx';
import { HeroAnalyzer } from './components/HeroAnalyzer.tsx';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [analyzing, setAnalyzing] = useState(false);

  const handleAnalyze = (url: string) => {
    setAnalyzing(true);
    setTimeout(() => {
      alert('Análisis de: ' + url + '\n\nPronto: conexión real con Gemini y comparables.');
      setAnalyzing(false);
    }, 600);
  };

  return (
    <div className="min-h-screen bg-[#F8FAF9]">
      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        onStartAnalyze={() => document.getElementById('analyzer')?.scrollIntoView({ behavior: 'smooth' })}
      />
      <HeroAnalyzer onAnalyzeUrl={handleAnalyze} analyzing={analyzing} />

      <section className="max-w-6xl mx-auto px-6 py-16">
        <h2 className="text-2xl font-semibold text-[#134E4A] mb-2">Cómo funciona</h2>
        <p className="text-gray-600 mb-10">Tres pasos para saber si el precio cierra.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { n: '1', t: 'Pegá el link', d: 'Copiá el enlace de InfoCasas, Mercado Libre o la página de la inmobiliaria.' },
            { n: '2', t: 'Analizamos la zona', d: 'Buscamos propiedades similares y calculamos el valor real por m².' },
            { n: '3', t: 'Te damos el veredicto', d: 'Sabés si es justo, caro o si hay mejores opciones a una o dos cuadras.' },
          ].map((s) => (
            <div key={s.n} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
              <div className="w-10 h-10 bg-[#0F766E] text-white rounded-xl flex items-center justify-center font-bold mb-4">{s.n}</div>
              <h3 className="font-medium text-lg mb-2 text-[#134E4A]">{s.t}</h3>
              <p className="text-gray-600 text-sm leading-relaxed">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-gray-100 py-8 text-center text-sm text-gray-500">
        CasasMatch · Uruguay · 2026
      </footer>
    </div>
  );
}
