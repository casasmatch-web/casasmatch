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
    <section className="max-w-7xl mx-auto px-4 py-16">
      <h1 className="text-3xl sm:text-4xl font-bold text-[#183F46]">
        Pegá el link y sabé si el precio es justo
      </h1>
      <p className="mt-4 text-[#263238]/80">
        Análisis inmobiliario para Uruguay. Compará precios y encontrá mejores opciones en la zona.
      </p>
      <form onSubmit={handleSubmit} className="mt-8 bg-white border rounded-xl p-5 max-w-xl">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://www.infocasas.com.uy/..."
              className="w-full h-11 pl-10 pr-3 border rounded-lg"
            />
          </div>
          <button type="submit" disabled={analyzing} className="px-5 bg-[#183F46] text-white rounded-lg">
            {analyzing ? 'Analizando...' : 'Analizar'}
          </button>
        </div>
      </form>
    </section>
  );
}
