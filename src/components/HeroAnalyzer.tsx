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
    <section className="max-w-6xl mx-auto px-6 py-16 md:py-24">
      <div className="max-w-2xl">
        <div className="inline-flex items-center gap-2 text-sm font-medium text-[#0F766E] bg-[#F0FDFA] px-3 py-1 rounded-full mb-6">
          Análisis inmobiliario · Uruguay
        </div>

        <h1 className="text-4xl md:text-5xl font-bold text-[#134E4A] leading-tight tracking-tight">
          Pegá el link y sabé si el precio es justo
        </h1>

        <p className="mt-5 text-lg text-gray-600 leading-relaxed">
          Compará el valor por m², encontrá propiedades similares en la zona y tomá mejores decisiones antes de comprar o alquilar.
        </p>

        <form onSubmit={handleSubmit} className="mt-10 bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Link de InfoCasas, Mercado Libre o inmobiliaria
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://www.infocasas.com.uy/..."
                className="w-full h-12 pl-10 pr-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F766E] focus:border-transparent"
              />
            </div>
            <button
              type="submit"
              disabled={analyzing}
              className="h-12 px-6 bg-[#0F766E] hover:bg-[#115E59] text-white font-medium rounded-xl disabled:opacity-60 transition"
            >
              {analyzing ? 'Analizando...' : 'Analizar'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
