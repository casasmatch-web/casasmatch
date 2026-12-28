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

    const comparables = await fetchComparablesFromNextData(base.neighborhood);

    return res.status(200).json({ ...base, comparables });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Error al analizar el link' });
  }
}

function extractNextData(html: string): any {
  const m = html.match(/<script\s+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

async function fetchComparablesFromNextData(neighborhood: string) {
  if (!neighborhood || neighborhood === 'Montevideo') return [];

  const slugMap: Record<string, string> = {
    'Malvín': 'malvin',
    'Villa Colón': 'villa-colon',
    'Punta Carretas': 'punta-carretas',
    'Parque Rodó': 'parque-rodo',
    'Cordón': 'cordon',
    'Pocitos Nuevo': 'pocitos',
    'Buceo': 'bucero',
    'Pocitos': 'pocitos',
    'Centro': 'centro',
    'Carrasco': 'carrasco',
  };

  const slug = slugMap[neighborhood] || neighborhood.toLowerCase().replace(/\s+/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const searchUrl = `https://www.infocasas.com.uy/venta/apartamentos/montevideo/${slug}`;

  try {
    const res = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html',
      },
    });

    if (!res.ok) return [];

    const html = await res.text();
    const next = extractNextData(html);
    if (!next) return [];

    // Buscar el array de listings en pageProps
    const pageProps = next?.props?.pageProps || {};
    let listings: any[] = [];

    if (Array.isArray(pageProps.listings)) listings = pageProps.listings;
    else if (Array.isArray(pageProps.data?.listings)) listings = pageProps.data.listings;
    else if (Array.isArray(pageProps.searchResults)) listings = pageProps.searchResults;
    else {
      // Buscar cualquier array de objetos con price y url
      const str = JSON.stringify(pageProps);
      const match = str.match(/"listings"\s*:\s*(\[[\s\S]*?\])/);
      if (match) {
        try { listings = JSON.parse(match[1]); } catch {}
      }
    }

    return listings.slice(0, 10).map((item: any) => {
      const price = Number(item.price || item.precio || 0);
      const area = Number(item.area || item.m2 || item.superficie || 0);
      const img = item.image || item.images?.[0] || item.foto || null;
      const url = item.url || item.link || (item.id ? `https://www.infocasas.com.uy/${item.slug || 'propiedad'}/${item.id}` : null);

      return {
        title: (item.title || item.titulo || 'Apartamento').slice(0, 70),
        price,
        area,
        pricePerM2: area && price ? Math.round(price / area) : 0,
        similarity: 80,
        url,
        image: img,
      };
    }).filter((c) => c.price > 10000 && c.url);
  } catch {
    return [];
  }
}

function extractPropertyData(html: string, url: string) {
  const isInfoCasas = url.includes('infocasas');
  const isML = url.includes('mercadolibre');

  const next = extractNextData(html);
  const listing = next?.props?.pageProps?.data || next?.props?.pageProps?.listing || {};

  const priceMatch = html.match(/U\$S\s*([\d.]+)/i) || html.match(/USD\s*([\d.]+)/i);
  const areaMatch = html.match(/(\d+)\s*m²/i) || html.match(/(\d+)\s*m2/i);
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);

  let neighborhood = 'Montevideo';
  if (listing.neighborhood) neighborhood = listing.neighborhood;
  else if (listing.barrio) neighborhood = listing.barrio;
  else {
    const locMatch = html.match(/(?:barrio|zona)[^<]{0,30}(Pocitos|Malvín|Cordón|Centro|Villa Colón|Lezica|Buceo|Punta Carretas|Carrasco|Parque Rodó)/i);
    if (locMatch) neighborhood = locMatch[1];
  }

  const imageMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);

  const price = listing.price || (priceMatch ? parseFloat(priceMatch[1].replace(/\./g, '')) : null);
  const area = listing.area || listing.m2 || (areaMatch ? parseInt(areaMatch[1], 10) : null);
  const title = listing.title || (titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'Propiedad');
  const image = listing.image || imageMatch?.[1] || null;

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
    title: String(title).slice(0, 80),
    price, area, pricePerM2, zoneAvg, verdict, score, neighborhood, image,
    source: isInfoCasas ? 'InfoCasas' : isML ? 'Mercado Libre' : 'Otro',
  };
}
