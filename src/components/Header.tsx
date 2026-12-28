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
        <button onClick={() => onNavigate('home')} className="flex items-center gap-2.5">
          {/* House + pin icon */}
          <svg className="w-10 h-10" viewBox="0 0 40 40" fill="none">
            <path d="M20 4L6 16v18a2 2 0 002 2h24a2 2 0 002-2V16L20 4z" stroke="url(#logoGrad)" strokeWidth="2.5" fill="none" />
            <path d="M20 14c-2.2 0-4 1.8-4 4 0 3 4 7 4 7s4-4 4-7c0-2.2-1.8-4-4-4zm0 5.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" fill="url(#logoGrad)" />
            <defs>
              <linearGradient id="logoGrad" x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
                <stop stopColor="#0D9488" />
                <stop offset="1" stopColor="#14B8A6" />
              </linearGradient>
            </defs>
          </svg>

          {/* Wordmark */}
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
