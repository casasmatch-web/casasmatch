import { useState } from 'react';

export type ActiveView = 'home' | 'results' | 'map' | 'how-it-works' | 'manual';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onStartAnalyze: () => void;
}

export function Header({ onNavigate, onStartAnalyze }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <button onClick={() => onNavigate('home')} className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#0F766E] rounded-lg flex items-center justify-center text-white font-bold text-sm">CM</div>
          <span className="text-xl font-semibold text-[#0F766E]" style={{ fontFamily: 'Plus Jakarta Sans' }}>CasasMatch</span>
        </button>

        <nav className="hidden md:flex items-center gap-7 text-sm text-gray-600">
          <button onClick={() => onNavigate('home')} className="hover:text-[#0F766E]">Analizar</button>
          <button onClick={() => onNavigate('map')} className="hover:text-[#0F766E]">Mapa</button>
          <button onClick={() => onNavigate('how-it-works')} className="hover:text-[#0F766E]">Cómo funciona</button>
        </nav>

        <button
          onClick={onStartAnalyze}
          className="bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium px-4 py-2 rounded-lg transition"
        >
          Analizar propiedad
        </button>
      </div>
    </header>
  );
}
