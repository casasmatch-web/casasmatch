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

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'home', label: 'Analizar propiedad' },
    { id: 'map', label: 'Explorar mapa' },
    { id: 'how-it-works', label: 'Cómo funciona' },
  ];

  const handleNav = (view: ActiveView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#DDE3DC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-xl font-bold tracking-tight text-[#183F46] whitespace-nowrap shrink-0 cursor-pointer"
        >
          CasasMatch
        </button>
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#263238]/80">
          {navItems.map((item) => (
            <button key={item.id} type="button" onClick={() => handleNav(item.id)} className="py-1">
              {item.label}
            </button>
          ))}
        </nav>
        <button type="button" onClick={onStartAnalyze} className="hidden sm:inline-flex px-4 py-2 text-sm font-medium text-white bg-[#183F46] rounded-lg">
          Analizar propiedad
        </button>
      </div>
    </header>
  );
}
