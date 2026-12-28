import { useState } from 'react';
import { Header, type ActiveView } from './components/Header.tsx';
import { HeroAnalyzer } from './components/HeroAnalyzer.tsx';
import { Link2, Home, CheckCircle } from 'lucide-react';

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
    <div className="min-h-screen bg-white">
      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        onStartAnalyze={() => document.getElementById('analyzer')?.scrollIntoView({ behavior: 'smooth' })}
      />
      <HeroAnalyzer onAnalyzeUrl={handleAnalyze} analyzing={analyzing} />

      <section className="bg-[#FAFBFC] py-16">
        <div className="max-w-5xl mx-auto px-6">
          <div className="flex items-center justify-center gap-3 mb-12">
            <div className="w-10 h-10 bg-[#0D9488] rounded-full flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            </div>
            <h2 className="text-2xl font-semibold text-[#134E4A]">Cómo funciona</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-10 text-center">
            <div>
              <div className="w-16 h-16 mx-auto bg-[#F0FDFA] rounded-full flex items-center justify-center mb-4">
                <Link2 className="w-7 h-7 text-[#0D9488]" />
              </div>
              <div className="flex items-center justify-center gap-2 mb-2">
                <span className="w-6 h-6 bg-[#0D9488] text-white text-xs font-bold rounded-full flex items-center justify-center">1</span>
                <h3 className="font-semibold text-[#134E4A]">Pegá el link</h3>
              </div>
              <p className="text-sm text-gray-600">Ingresá el link de la propiedad de InfoCasas o Mercado Libre.</p>
            </div>
            <div>
              <div className="w-16 h-16 mx-auto bg-[#FFF1F2] rounded-full flex items-center justify-center mb-4">
                <Home className="w-7 h-7 text-[#F43F5E]" />
              </div>
              <div className="flex items-center justify-center gap-2 mb-2">
                <span className="w-6 h-6 bg-[#F43F5E] text-white text-xs font-bold rounded-full flex items-center justify-center">2</span>
                <h3 className="font-semibold text-[#134E4A]">Analizamos el precio y la zona</h3>
              </div>
              <p className="text-sm text-gray-600">Comparamos con datos reales de mercado en Uruguay.</p>
            </div>
            <div>
              <div className="w-16 h-16 mx-auto bg-[#F0FDFA] rounded-full flex items-center justify-center mb-4">
                <CheckCircle className="w-7 h-7 text-[#0D9488]" />
              </div>
              <div className="flex items-center justify-center gap-2 mb-2">
                <span className="w-6 h-6 bg-[#0D9488] text-white text-xs font-bold rounded-full flex items-center justify-center">3</span>
                <h3 className="font-semibold text-[#134E4A]">Te decimos si es justo</h3>
              </div>
              <p className="text-sm text-gray-600">Obtené un análisis claro y objetivo para tomar la mejor decisión.</p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-gray-100 py-8 text-center text-sm text-gray-400">
        CasasMatch · Uruguay · 2026
      </footer>
    </div>
  );
}
