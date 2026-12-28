import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type ActiveView = 'home' | 'results' | 'map' | 'how-it-works' | 'manual';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onStartAnalyze: () => void;
}

export function Header({ activeView, onNavigate, onStartAnalyze }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-xl font-bold text-[#183F46]"
        >
          CasasMatch
        </button>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-700">
          <button onClick={() => onNavigate('home')} className="hover:text-[#183F46]">Analizar propiedad</button>
          <button onClick={() => onNavigate('map')} className="hover:text-[#183F46]">Explorar mapa</button>
          <button onClick={() => onNavigate('how-it-works')} className="hover:text-[#183F46]">Cómo funciona</button>
        </nav>

        <button
          type="button"
          onClick={onStartAnalyze}
          className="hidden sm:inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-[#183F46] rounded-lg hover:bg-[#112E33]"
        >
          Analizar propiedad
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-white border-t px-4 py-4 space-y-2">
          <button onClick={() => { onNavigate('home'); setMobileOpen(false); }} className="block w-full text-left py-2">Analizar propiedad</button>
          <button onClick={() => { onNavigate('map'); setMobileOpen(false); }} className="block w-full text-left py-2">Explorar mapa</button>
          <button onClick={() => { onNavigate('how-it-works'); setMobileOpen(false); }} className="block w-full text-left py-2">Cómo funciona</button>
        </div>
      )}
    </header>
  );
}
