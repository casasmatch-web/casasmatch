export type ActiveView = 'home' | 'results' | 'map' | 'how-it-works' | 'manual' | 'directorio' | 'resultado';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onStartAnalyze: () => void;
}

export function Header({ onNavigate, onStartAnalyze }: HeaderProps) {
  const scrollTo = (id: string) => {
    onNavigate('home');
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  return (
    <header className="bg-white border-b border-gray-100 sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between">
        <button onClick={() => scrollTo('top')} className="flex items-center gap-2.5">
          <svg className="w-10 h-10" viewBox="0 0 40 40" fill="none">
            <path d="M20 6L8 16.5V32a2 2 0 002 2h20a2 2 0 002-2V16.5L20 6z" stroke="#0D9488" strokeWidth="2.2" strokeLinejoin="round" fill="none" />
            <circle cx="20" cy="20" r="3.2" fill="#0D9488" />
            <path d="M20 23.2L20 27" stroke="#0D9488" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
          <div className="text-left leading-none">
            <div className="text-[22px] font-bold tracking-tight" style={{ fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif' }}>
              <span className="text-[#0F766E]">Casas</span><span className="text-[#F97316]">Match</span>
            </div>
            <div className="text-[10px] tracking-[0.14em] text-gray-400 font-medium mt-1 uppercase">
              Análisis Inmobiliario Uruguay
            </div>
          </div>
        </button>

        <nav className="hidden md:flex items-center gap-8 text-sm text-gray-600">
          <button onClick={() => scrollTo('como-funciona')} className="hover:text-[#0F766E]">Cómo funciona</button>
          <button onClick={() => scrollTo('sobre-nosotros')} className="hover:text-[#0F766E]">Sobre nosotros</button>
          <button onClick={() => scrollTo('faq')} className="hover:text-[#0F766E]">Preguntas frecuentes</button>
          <button onClick={() => onNavigate('directorio')} className="hover:text-[#0F766E]">Directorio</button>
        </nav>

        <div className="flex items-center gap-3">
          <button onClick={() => onNavigate('directorio')} className="md:hidden text-sm text-[#0F766E]">Directorio</button>
          <button
            onClick={onStartAnalyze}
            className="bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-medium px-5 py-2.5 rounded-full transition"
          >
            Contacto
          </button>
        </div>
      </div>
    </header>
  );
}
