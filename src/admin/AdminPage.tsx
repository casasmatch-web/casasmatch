import { useEffect, useState, type FormEvent } from 'react';

type Report = {
  visitors: { today: number; d7: number; d30: number };
  analyses: { started: number; done: number; failed: number; completion: number | null };
  pages: { label: string; total: number }[];
  sources: { label: string; total: number }[];
  devices: { mobile: number; desktop: number };
  portals: { portal: string; queries: number; found: number; errors: number }[];
  places: { label: string; total: number }[];
  kinds: { label: string; total: number }[];
  physical: number;
  samples: number;
  copies: number;
  agencies: { label: string; total: number }[];
  daily: { day: string; visits: number; analyses: number }[];
  ai: { label: string; total: number }[];
  incidents: { t: number; name: string; portal?: string | null }[];
};

type Payload = {
  configured?: boolean;
  storage?: boolean;
  storageReason?: string | null;
  ga4?: boolean;
  error?: string;
  report?: Report;
};

function csrf(): string {
  const row = document.cookie.split('; ').find((item) => item.startsWith('cm_csrf='));
  return row ? decodeURIComponent(row.slice('cm_csrf='.length)) : '';
}

function Bars({ rows }: { rows: { label: string; total: number }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.total));
  if (!rows.length) return <p className="text-sm text-gray-500">Sin datos en este período.</p>;
  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <div key={row.label} className="text-sm">
          <div className="flex justify-between gap-3"><span>{row.label}</span><span>{row.total}</span></div>
          <div className="h-2 bg-gray-100 rounded"><div className="h-2 bg-[#0D9488] rounded" style={{ width: `${(row.total / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

export function AdminPage() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState<'resumen' | 'analisis' | 'inmobiliarias' | 'seo' | 'geo' | 'salud'>('resumen');

  const load = async (period = days) => {
    const response = await fetch(`/api/admin?action=summary&days=${period}`, { credentials: 'include' });
    const data = await response.json() as Payload;
    setPayload(data);
    if (!response.ok && response.status !== 401 && data.error) setError(data.error);
    return response.status;
  };

  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.append(meta);
    }
    meta.setAttribute('content', 'noindex, nofollow');
    void load(30);
  }, []);

  const enter = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const response = await fetch('/api/admin?action=login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json() as Payload;
    if (!response.ok) {
      setError(data.error || 'No se pudo entrar');
      return;
    }
    setPassword('');
    const status = await load(days);
    if (status === 401) setError('El ingreso fue aceptado, pero la sesión no quedó guardada.');
  };

  const leave = async () => {
    await fetch('/api/admin?action=logout', { method: 'POST', credentials: 'include', headers: { 'x-csrf': csrf() } });
    setPayload(null);
    await load(days);
  };

  if (!payload) return <main className="p-8 text-sm text-gray-500">Cargando el panel…</main>;
  if (payload.configured === false) {
    return (
      <main className="max-w-2xl mx-auto p-6">
        <h1 className="text-2xl font-bold text-[#134E4A]">El administrador todavía no tiene credenciales</h1>
        <p className="mt-3 text-sm text-gray-600">No hay una contraseña en el código. Hasta que cargues estas variables en Vercel, nadie puede entrar y no se muestran métricas.</p>
        <ol className="mt-4 text-sm text-gray-700 list-decimal pl-5 space-y-2">
          <li>En tu computadora, dentro del proyecto: <code>node scripts/admin-hash.mjs "una frase larga"</code></li>
          <li>En Vercel, Settings, Environment Variables, creá <code>ADMIN_EMAIL</code> con tu correo, <code>ADMIN_PASSWORD_HASH</code> y <code>ADMIN_SESSION_SECRET</code> con lo que imprime el script.</li>
          <li>Creá una base gratis en Upstash Redis y copiá <code>UPSTASH_REDIS_REST_URL</code> y <code>UPSTASH_REDIS_REST_TOKEN</code>.</li>
          <li>Volvé a publicar el proyecto. Recién ahí esta pantalla pide el correo y la contraseña.</li>
        </ol>
        <p className="mt-4 text-sm text-gray-500">Medición externa: Search Console, Bing y GA4 siguen sin conectar. Los pasos están en la pestaña SEO después de entrar. No inventé clics ni posiciones.</p>
      </main>
    );
  }
  if (!payload.report) {
    return (
      <main className="max-w-md mx-auto p-6">
        <h1 className="text-2xl font-bold text-[#134E4A]">CasasMatch</h1>
        <p className="text-sm text-gray-500 mb-4">Panel privado. No está enlazado en el sitio público.</p>
        <form onSubmit={enter} className="space-y-3">
          <input className="w-full border rounded-xl px-3 py-2" type="text" autoComplete="username" placeholder="Usuario" value={email} onChange={(event) => setEmail(event.target.value)} />
          <input className="w-full border rounded-xl px-3 py-2" type="password" autoComplete="current-password" placeholder="Contraseña" value={password} onChange={(event) => setPassword(event.target.value)} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="bg-[#0F766E] text-white rounded-full px-4 py-2 text-sm" type="submit">Entrar</button>
        </form>
      </main>
    );
  }

  const report = payload.report;
  return (
    <main className="max-w-5xl mx-auto p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold text-[#134E4A]">Panel</h1>
        <div className="flex gap-2 text-sm">
          {[1, 7, 30].map((period) => (
            <button key={period} className={`px-3 py-1 rounded-full ${days === period ? 'bg-[#134E4A] text-white' : 'bg-white'}`} onClick={() => { setDays(period); void load(period); }}>{period === 1 ? 'Hoy' : `${period} días`}</button>
          ))}
          <a className="px-3 py-1 text-[#0D9488]" href={`/api/admin?action=export&days=${days}`}>CSV</a>
          <button className="px-3 py-1" onClick={() => void leave()}>Salir</button>
        </div>
      </div>
      {!payload.storage && <p className="text-sm text-amber-800 bg-amber-50 rounded-xl p-3 mb-4">{payload.storageReason}</p>}
      <div className="flex gap-2 mb-4 text-sm flex-wrap">
        {(['resumen', 'analisis', 'inmobiliarias', 'seo', 'geo', 'salud'] as const).map((item) => (
          <button key={item} className={`px-3 py-1 rounded-full ${tab === item ? 'bg-[#F97316] text-white' : 'bg-white'}`} onClick={() => setTab(item)}>{item}</button>
        ))}
      </div>
      {tab === 'resumen' && (
        <section className="grid md:grid-cols-4 gap-3">
          <Card label="Visitas hoy" value={report.visitors.today} />
          <Card label="Visitas 7 días" value={report.visitors.d7} />
          <Card label="Visitas 30 días" value={report.visitors.d30} />
          <Card label="Análisis completados" value={report.analyses.done} />
          <Card label="Análisis iniciados" value={report.analyses.started} />
          <Card label="Finalización" value={report.analyses.completion == null ? '—' : `${report.analyses.completion}%`} />
          <Card label="Fallidos" value={report.analyses.failed} />
          <Card label="Móvil / escritorio" value={`${report.devices.mobile} / ${report.devices.desktop}`} />
          <div className="md:col-span-2 bg-white rounded-2xl p-4"><h2 className="font-semibold text-[#134E4A] mb-2">Por día</h2><Bars rows={report.daily.map((row) => ({ label: row.day, total: row.visits }))} /></div>
          <div className="md:col-span-2 bg-white rounded-2xl p-4"><h2 className="font-semibold text-[#134E4A] mb-2">Origen</h2><Bars rows={report.sources} /></div>
        </section>
      )}
      {tab === 'analisis' && (
        <section className="grid md:grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl p-4"><h2 className="font-semibold text-[#134E4A] mb-2">Portales en análisis terminados</h2><Bars rows={report.portals.map((row) => ({ label: `${row.portal} · ${row.errors} errores`, total: row.queries }))} /></div>
          <div className="bg-white rounded-2xl p-4"><h2 className="font-semibold text-[#134E4A] mb-2">Lugares</h2><Bars rows={report.places} /></div>
          <div className="bg-white rounded-2xl p-4"><h2 className="font-semibold text-[#134E4A] mb-2">Tipo</h2><Bars rows={report.kinds} /></div>
          <div className="bg-white rounded-2xl p-4 text-sm text-gray-600">
            <p>Propiedades físicas sumadas en los análisis del período: {report.physical}.</p>
            <p>Comparables que entraron en una mediana: {report.samples}.</p>
            <p>Publicaciones del mismo inmueble, apartadas: {report.copies}.</p>
            <p className="mt-2">Un portal sin respuesta no suma una consulta exitosa. Mercado Libre solo aparece si se leyó una ficha.</p>
          </div>
        </section>
      )}
      {tab === 'inmobiliarias' && (
        <section className="bg-white rounded-2xl p-4">
          <h2 className="font-semibold text-[#134E4A] mb-1">Inmobiliarias que la gente analizó</h2>
          <p className="text-sm text-gray-500 mb-3">Cada análisis terminado cuenta una vez, con el nombre que trae la ficha. No se guarda el link. Los análisis anteriores a este cambio no tienen nombre.</p>
          <Bars rows={report.agencies || []} />
        </section>
      )}
      {tab === 'seo' && (
        <section className="bg-white rounded-2xl p-4 text-sm text-gray-700 space-y-3">
          <h2 className="font-semibold text-[#134E4A]">Search Console, Bing y Analytics</h2>
          <p>Para mejorar el sitio falta una sola fuente: qué búsquedas de Google traen gente. Eso no está en Analytics. Está en Search Console. La etiqueta de verificación ya está en la portada. Entrá a search.google.com/search-console, agregá https://www.casasmatch.store, elegí la etiqueta HTML y enviá https://www.casasmatch.store/sitemap.xml. No uses el método de DNS: ese falló. Bing se agrega en bing.com/webmasters con el mismo sitemap.</p>
          <p>GA4: las visitas salen solo del contenedor GTM-PVRQCRT7, que ya tiene la propiedad G-XL4GTCGJEH. No se carga una segunda vez. El panel no inventa clics ni posiciones.</p>
          <h3 className="font-medium text-[#134E4A]">Páginas de entrada medidas por CasasMatch</h3>
          <Bars rows={report.pages} />
        </section>
      )}
      {tab === 'geo' && (
        <section className="bg-white rounded-2xl p-4 text-sm text-gray-700">
          <h2 className="font-semibold text-[#134E4A] mb-2">Referencias de herramientas de IA</h2>
          <p className="mb-3">Solo cuenta una visita si el navegador envió un referrer de ChatGPT, Perplexity, Gemini, Copilot, Claude o You.com. No mide menciones ni citas. Si el referrer viene vacío, no se inventa el origen.</p>
          <Bars rows={report.ai} />
        </section>
      )}
      {tab === 'salud' && (
        <section className="bg-white rounded-2xl p-4 text-sm text-gray-700">
          <h2 className="font-semibold text-[#134E4A] mb-2">Últimos fallos registrados</h2>
          {report.incidents.length === 0 ? <p>No hay fallos de extracción en este período.</p> : (
            <ul className="space-y-1">{report.incidents.map((item) => <li key={`${item.t}${item.name}`}>{new Date(item.t).toLocaleString('es-UY')} · {item.portal || 'sin portal'} · {item.name}</li>)}</ul>
          )}
          <p className="mt-3">El límite de intentos de entrada vive en cada instancia del servidor y se reinicia si esa instancia se apaga. La contraseña no está en el repositorio.</p>
        </section>
      )}
    </main>
  );
}

function Card({ label, value }: { label: string; value: string | number }) {
  return <div className="bg-white rounded-2xl p-4"><div className="text-2xl font-semibold text-[#134E4A]">{value}</div><div className="text-sm text-gray-500">{label}</div></div>;
}
