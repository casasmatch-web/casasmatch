import { Link2, ArrowRight, ShieldCheck, BarChart3, Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';

interface HeroAnalyzerProps {
  onAnalyzeUrl: (url: string) => void;
  analyzing?: boolean;
}

export function HeroAnalyzer({ onAnalyzeUrl, analyzing = false }: HeroAnalyzerProps) {
  const [urlInput, setUrlInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onAnalyzeUrl(urlInput.trim());
  };

  return (
    <section id="analyzer" className="bg-white">
      <div className="max-w-4xl mx-auto px-6 pt-12 pb-16 text-center">
        <h1 className="text-4xl md:text-5xl font-bold text-[#1A2E32] leading-[1.1] tracking-tight">
          Pegá el link y sabé<br />
          <span className="text-[#0D9488]">si el precio</span>{' '}
          <span className="text-[#F97316]">es justo</span>
        </h1>

        <p className="mt-5 text-lg text-gray-600 max-w-xl mx-auto">
          Leemos la publicación y la comparamos con avisos de InfoCasas, Casas y Más, Gallito y Casasweb en la misma zona. Si no hay muestra suficiente, no inventamos un precio.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col sm:flex-row gap-3 max-w-xl mx-auto">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Link de la publicación: un portal o el sitio de la inmobiliaria"
              className="w-full h-14 pl-11 pr-4 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent text-base"
            />
          </div>
          <button
            type="submit"
            disabled={analyzing}
            className="h-14 px-6 bg-[#F97316] hover:bg-[#EA580C] text-white font-medium rounded-xl disabled:opacity-60 transition flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {analyzing ? 'Buscando similitudes...' : 'Analizar propiedad'} <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-gray-500">
          <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-[#0D9488]" /> Todo Uruguay</span>
          <span className="hidden sm:inline text-gray-300">|</span>
          <span className="flex items-center gap-1.5"><BarChart3 className="w-4 h-4 text-[#0D9488]" /> InfoCasas, Casas y Más, Gallito y Casasweb</span>
          <span className="hidden sm:inline text-gray-300">|</span>
          <span className="flex items-center gap-1.5"><Lock className="w-4 h-4 text-[#0D9488]" /> Sin registro</span>
        </div>
      </div>
    </section>
  );
}
