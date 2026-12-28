import { Link2, ArrowRight, MapPin, BarChart3, ShieldCheck } from 'lucide-react';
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
    <section id="analyzer" className="relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-[#F0FDFA] to-[#F8FAF9]" />
      <div className="relative max-w-6xl mx-auto px-6 pt-16 pb-20">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-[#0F766E] bg-white border border-[#CCFBF1] px-3 py-1 rounded-full mb-6 shadow-sm">
              <ShieldCheck className="w-4 h-4" /> Análisis inmobiliario · Uruguay
            </div>

            <h1 className="text-4xl md:text-[46px] font-bold text-[#134E4A] leading-[1.08] tracking-tight">
              Pegá el link y sabé si el precio es justo
            </h1>

            <p className="mt-5 text-lg text-gray-600 leading-relaxed max-w-xl">
              Compará el valor por m² con propiedades similares de la zona y descubrí si hay mejores opciones a una o dos cuadras.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 bg-white border border-gray-200 rounded-2xl p-5 shadow-md max-w-xl">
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
                  className="h-12 px-6 bg-[#0F766E] hover:bg-[#115E59] text-white font-medium rounded-xl disabled:opacity-60 transition flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {analyzing ? 'Analizando...' : 'Analizar'} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>

            <div className="mt-6 flex flex-wrap gap-6 text-sm text-gray-500">
              <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-[#0F766E]" /> Comparables en la zona</span>
              <span className="flex items-center gap-1.5"><BarChart3 className="w-4 h-4 text-[#0F766E]" /> Valor por m²</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border border-gray-200 shadow-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium text-[#0F766E] bg-[#F0FDFA] px-2.5 py-1 rounded-full">Análisis de ejemplo</span>
                <span className="text-xs text-gray-400">Pocitos</span>
              </div>
              <div className="aspect-[4/3] bg-gradient-to-br from-[#134E4A] to-[#0F766E] rounded-2xl mb-4 flex items-end p-5 text-white">
                <div>
                  <p className="text-sm opacity-80">2 dormitorios · 78 m²</p>
                  <p className="text-2xl font-bold mt-1">USD 185.000</p>
                </div>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Promedio zona</span><span className="font-medium">USD 210.000</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Diferencia</span><span className="font-medium text-[#0F766E]">-12%</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Veredicto</span><span className="font-medium text-[#0F766E]">Buen precio</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
