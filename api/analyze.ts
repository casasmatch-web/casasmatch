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

    const comparables = await fetchDirectComparables(base.neighborhood);

    return res.status(200).json({ ...base, comparables });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Error al analizar el link' });
  }
}

async function fetchDirectComparables(neighborhood: string) {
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
  };

  const slug = slugMap[neighborhood] || neighborhood.toLowerCase().replace(/\s+/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const searchUrl = `https://www.infocasas.com.uy/venta/apartamentos/montevideo/${slug}`;

  try {
    const res = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'es-UY,es;q=0.9',
      },
    });

    if (!res.ok) return [];

    const html = await res.text();

    const results: any[] = [];
    const seen = new Set<string>();

    // Buscar bloques de listado más flexibles
    const linkRegex = /href=["'](https:\/\/www\.infocasas\.com\.uy\/(?:venta|apartamento)[^"']+)["']/gi;
    const links: string[] = [];
    let m;
    while ((m = linkRegex.exec(html)) !== null) {
      const u = m[1].split('?')[0];
      if (!seen.has(u) && u.includes('/')) {
        seen.add(u);
        links.push(u);
      }
    }

    // Para cada link candidato, intentar extraer datos cercanos
    for (const link of links.slice(0, 20)) {
      if (results.length >= 8) break;

      const idx = html.indexOf(link);
      if (idx === -1) continue;

      const chunk = html.slice(Math.max(0, idx - 500), idx + 1500);

      const priceMatch = chunk.match(/U\$S\s*([\d.]+)/i);
      const areaMatch = chunk.match(/(\d+)\s*m²/i) || chunk.match(/(\d+)\s*m2/i);
      const imgMatch = chunk.match(/src=["'](https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
      const titleMatch = chunk.match(/>([^<]{10,80})</);

      const price = priceMatch ? parseFloat(priceMatch[1].replace(/\./g, '')) : 0;
      const area = areaMatch ? parseInt(areaMatch[1], 10) : 0;

      if (price < 10000) continue;

      results.push({
        title: (titleMatch ? titleMatch[1].trim() : 'Apartamento').slice(0, 70),
        price,
        area,
        pricePerM2: area ? Math.round(price / area) : 0,
        similarity: 78,
        url: link,
        image: imgMatch ? imgMatch[1] : null,
      });
    }

    return results;
  } catch {
    return [];
  }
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
