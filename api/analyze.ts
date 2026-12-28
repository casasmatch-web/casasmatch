import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { url } = req.body as { url?: string };
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'URL requerida' });
  }

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CasasMatch/1.0; +https://casasmatch.store)',
        'Accept': 'text/html,application/xhtml+xml',
      },
    });

    if (!response.ok) {
      return res.status(422).json({ error: 'No se pudo acceder al aviso' });
    }

    const html = await response.text();
    const base = extractPropertyData(html, url);

    const comparables = await Promise.race([
      fetchApifyComparables(base.neighborhood),
      new Promise<any[]>((resolve) => setTimeout(() => resolve([]), 12000)),
    ]);

    return res.status(200).json({ ...base, comparables });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Error al analizar el link' });
  }
}

const nearby: Record<string, string[]> = {
  'Malvín': ['malvin', 'bucero', 'punta-carretas'],
  'Buceo': ['bucero', 'malvin', 'punta-carretas'],
  'Pocitos': ['pocitos', 'punta-carretas', 'bucero'],
  'Punta Carretas': ['punta-carretas', 'pocitos', 'parque-rodo'],
  'Villa Colón': ['villa-colon', 'lezica'],
  'Lezica': ['lezica', 'villa-colon'],
  'Cordón': ['cordon', 'centro', 'parque-rodo'],
  'Centro': ['centro', 'cordon', 'ciudad-vieja'],
};

async function fetchApifyComparables(neighborhood: string) {
  const token = process.env.APIFY_TOKEN;
  if (!token || !neighborhood || neighborhood === 'Montevideo') return [];

  const slugs = nearby[neighborhood] || [
    neighborhood.toLowerCase().replace(/\s+/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
  ];

  const allItems: any[] = [];

  for (const slug of slugs.slice(0, 2)) {
    try {
      const searchUrl = `https://www.infocasas.com.uy/venta/apartamentos/montevideo/${slug}`;

      const runRes = await fetch(
        `https://api.apify.com/v2/acts/gio21~infocasas-scraper/runs?token=${token}&waitForFinish=12`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            startUrls: [{ url: searchUrl }],
            maxItems: 6,
          }),
        }
      );

      if (!runRes.ok) continue;

      const run = await runRes.json();
      const datasetId = run.data?.defaultDatasetId;
      if (!datasetId) continue;

      const itemsRes = await fetch(
        `https://api.apify.com/v2/datasets/${datasetId}/items?token=${token}&limit=6`
      );
      if (!itemsRes.ok) continue;

      const items = await itemsRes.json();
      if (Array.isArray(items)) allItems.push(...items);
    } catch {
      // seguir con el siguiente barrio
    }
  }

  // Eliminar duplicados por URL
  const seen = new Set<string>();
  const unique = allItems.filter((item) => {
    const u = item.url || item.link;
    if (!u || seen.has(u)) return false;
    seen.add(u);
    return true;
  });

  return unique.slice(0, 10).map((item: any) => ({
    title: item.title || 'Propiedad',
    price: Number(item.price) || 0,
    area: Number(item.area || item.m2 || item.surface) || 0,
    pricePerM2: item.price && (item.area || item.m2)
      ? Math.round(Number(item.price) / Number(item.area || item.m2))
      : 0,
    similarity: 80,
    url: item.url || item.link,
    image: item.image || item.imageUrl || (Array.isArray(item.images) ? item.images[0] : null),
  }));
}

function extractPropertyData(html: string, url: string) {
  const isInfoCasas = url.includes('infocasas');
  const isML = url.includes('mercadolibre');

  const priceMatch = html.match(/U\$S\s*([\d.]+)/i) || html.match(/USD\s*([\d.]+)/i) || html.match(/([\d.]+)\s*USD/i);
  const areaMatch = html.match(/(\d+)\s*m²/i) || html.match(/(\d+)\s*m2/i);
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const locationMatch = html.match(/Lezica|Pocitos|Cordón|Centro|Villa Colón|Malvín|Buceo|Parque Rodó|Tres Cruces|Aguada|Barrio Sur|Ciudad Vieja|Palermo|Punta Carretas|Carrasco|Pocitos Nuevo/i);
  const imageMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
    || html.match(/<img[^>]+src=["'](https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);

  const price = priceMatch ? parseFloat(priceMatch[1].replace(/\./g, '')) : null;
  const area = areaMatch ? parseInt(areaMatch[1], 10) : null;
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'Propiedad';
  const neighborhood = locationMatch ? locationMatch[0] : 'Montevideo';
  const image = imageMatch ? imageMatch[1] : null;

  const pricePerM2 = price && area ? Math.round(price / area) : null;

  const zoneAverages: Record<string, number> = {
    'Pocitos': 4200, 'Punta Carretas': 4500, 'Cordón': 3900, 'Centro': 3200,
    'Malvín': 3600, 'Buceo': 3800, 'Villa Colón': 2200, 'Lezica': 2100,
    'Parque Rodó': 3700, 'Tres Cruces': 3400, 'Carrasco': 4800, 'default': 3500,
  };

  const zoneAvg = zoneAverages[neighborhood] || zoneAverages.default;
  let verdict: 'justo' | 'caro' | 'barato' = 'justo';
  let score = 70;

  if (pricePerM2 && zoneAvg) {
    const ratio = pricePerM2 / zoneAvg;
    if (ratio > 1.15) {
      verdict = 'caro';
      score = Math.max(40, Math.round(100 - (ratio - 1) * 200));
    } else if (ratio < 0.85) {
      verdict = 'barato';
      score = Math.min(95, Math.round(70 + (1 - ratio) * 150));
    } else {
      score = Math.round(70 + (1 - Math.abs(ratio - 1)) * 20);
    }
  }

  return {
    url,
    title: title.slice(0, 80),
    price, area, pricePerM2, zoneAvg, verdict, score, neighborhood, image,
    source: isInfoCasas ? 'InfoCasas' : isML ? 'Mercado Libre' : 'Otro',
  };
}
