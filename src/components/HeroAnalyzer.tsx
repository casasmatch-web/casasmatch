import { Link2, ArrowRight } from 'lucide-react';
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
    <section id="analyzer" className="max-w-6xl mx-auto px-6 pt-12 pb-20">
      <div className="grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <div className="inline-flex items-center gap-2 text-sm font-medium text-[#0F766E] bg-[#F0FDFA] px-3 py-1 rounded-full mb-6">
            Análisis inmobiliario · Uruguay
          </div>

          <h1 className="text-4xl md:text-5xl font-bold text-[#134E4A] leading-[1.1] tracking-tight">
            Pegá el link y sabé si el precio es justo
          </h1>

          <p className="mt-5 text-lg text-gray-600 leading-relaxed">
            Antes de comprar o alquilar, compará el valor real por m² y encontrá si hay mejores opciones a una o dos cuadras.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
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
                className="h-12 px-6 bg-[#0F766E] hover:bg-[#115E59] text-white font-medium rounded-xl disabled:opacity-60 transition flex items-center justify-center gap-2"
              >
                {analyzing ? 'Analizando...' : 'Analizar'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>

        <div className="hidden lg:block">
          <div className="bg-gradient-to-br from-[#0F766E] to-[#134E4A] rounded-3xl p-8 text-white h-[420px] flex flex-col justify-end">
            <p className="text-sm opacity-80 mb-2">Ejemplo de análisis</p>
            <p className="text-2xl font-semibold">Pocitos · 2 dormitorios</p>
            <p className="mt-2 text-3xl font-bold">USD 185.000</p>
            <p className="mt-1 text-sm opacity-90">12% por debajo del promedio de la zona</p>
          </div>
        </div>
      </div>
    </section>
  );
}
