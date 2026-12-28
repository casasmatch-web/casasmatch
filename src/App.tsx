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

      {/* Cómo funciona */}
      <section className="max-w-6xl mx-auto px-6 py-16 border-t border-gray-100">
        <h2 className="text-2xl font-semibold text-[#134E4A] mb-8">Cómo funciona</h2>
        <div className="grid md:grid-cols-3 gap-8">
          <div className="bg-white p-6 rounded-2xl border border-gray-100">
            <div className="w-10 h-10 bg-[#0F766E] text-white rounded-xl flex items-center justify-center font-bold mb-4">1</div>
            <h3 className="font-medium text-lg mb-2">Pegá el link</h3>
            <p className="text-gray-600 text-sm">Copiá el enlace de InfoCasas, Mercado Libre o la página de la inmobiliaria.</p>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-gray-100">
            <div className="w-10 h-10 bg-[#0F766E] text-white rounded-xl flex items-center justify-center font-bold mb-4">2</div>
            <h3 className="font-medium text-lg mb-2">Analizamos la zona</h3>
            <p className="text-gray-600 text-sm">Buscamos propiedades similares a 1-2 cuadras y calculamos el valor por m².</p>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-gray-100">
            <div className="w-10 h-10 bg-[#0F766E] text-white rounded-xl flex items-center justify-center font-bold mb-4">3</div>
            <h3 className="font-medium text-lg mb-2">Te damos el veredicto</h3>
            <p className="text-gray-600 text-sm">Sabés si el precio es justo, caro o si hay mejores opciones cerca.</p>
          </div>
        </div>
      </section>

      <footer className="border-t border-gray-100 py-8 text-center text-sm text-gray-500">
        CasasMatch · Uruguay · 2026
      </footer>
    </div>
  );
}
