import { useState } from 'react';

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
          <div className="w-10 h-10 bg-gradient-to-br from-[#0D9488] to-[#14B8A6] rounded-xl flex items-center justify-center">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
          </div>
          <div>
            <div className="text-xl font-bold text-[#134E4A] leading-none" style={{ fontFamily: 'Plus Jakarta Sans' }}>CasasMatch</div>
            <div className="text-[10px] tracking-[0.15em] text-gray-400 font-medium mt-0.5">- ANÁLISIS INMOBILIARIO URUGUAY -</div>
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
