import { Link2 } from 'lucide-react';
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
    <section className="max-w-7xl mx-auto px-4 py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="text-sm font-medium text-[#2D7370] mb-3">Análisis inmobiliario · Uruguay</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#183F46] leading-tight">
          Pegá el link y sabé si el precio es justo
        </h1>
        <p className="mt-4 text-gray-700 text-lg">
          Análisis inmobiliario para Uruguay. Compará precios y encontrá mejores opciones en la zona.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <label className="block text-sm font-medium text-[#183F46] mb-2">
            Enlace de la publicación
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://www.infocasas.com.uy/..."
                className="w-full h-11 pl-10 pr-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2D7370] focus:border-transparent"
              />
            </div>
            <button
              type="submit"
              disabled={analyzing}
              className="h-11 px-6 bg-[#183F46] text-white rounded-lg font-medium hover:bg-[#112E33] disabled:opacity-60"
            >
              {analyzing ? 'Analizando...' : 'Analizar'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
