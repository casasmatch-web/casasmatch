export type ActiveView = 'home' | 'results' | 'map' | 'how-it-works' | 'manual';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onStartAnalyze: () => void;
}

export function Header({ onNavigate, onStartAnalyze }: HeaderProps) {
  return (
    <header className="bg-white border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between">
        <button onClick={() => onNavigate('home')} className="flex items-center gap-3">
          {/* Logo icon */}
          <div className="w-11 h-11 bg-[#0D9488] rounded-xl flex items-center justify-center shrink-0">
            <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>

          {/* Text */}
          <div className="text-left">
            <div className="text-[22px] font-bold text-[#0F766E] leading-none tracking-tight" style={{ fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif' }}>
              CasasMatch
            </div>
            <div className="text-[11px] tracking-[0.12em] text-[#0F766E]/70 font-medium mt-1 uppercase">
              Análisis Inmobiliario Uruguay
            </div>
          </div>
        </button>

        <nav className="hidden md:flex items-center gap-8 text-sm text-gray-600">
          <button onClick={() => onNavigate('how-it-works')} className="hover:text-[#0F766E]">Cómo funciona</button>
          <button className="hover:text-[#0F766E]">Sobre nosotros</button>
          <button className="hover:text-[#0F766E]">Preguntas frecuentes</button>
        </nav>

        <button
          onClick={onStartAnalyze}
          className="border-2 border-[#0F766E] text-[#0F766E] text-sm font-medium px-5 py-2 rounded-full hover:bg-[#0F766E] hover:text-white transition"
        >
          Contacto
        </button>
      </div>
    </header>
  );
}
