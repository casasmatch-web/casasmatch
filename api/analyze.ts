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
    const data = extractPropertyData(html, url);

    return res.status(200).json(data);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Error al analizar el link' });
  }
}

function extractPropertyData(html: string, url: string) {
  const isInfoCasas = url.includes('infocasas');
  const isML = url.includes('mercadolibre');

  // Extracción básica por patrones comunes
  const priceMatch = html.match(/U\$S\s*([\d.]+)/i) || html.match(/USD\s*([\d.]+)/i) || html.match(/([\d.]+)\s*USD/i);
  const areaMatch = html.match(/(\d+)\s*m²/i) || html.match(/(\d+)\s*m2/i);
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const locationMatch = html.match(/Lezica|Pocitos|Cordón|Centro|Villa Colón|Malvín|Buceo|Parque Rodó|Tres Cruces|Aguada|Barrio Sur|Ciudad Vieja|Palermo|Punta Carretas|Carrasco|Pocitos Nuevo/i);

  const price = priceMatch ? parseFloat(priceMatch[1].replace(/\./g, '')) : null;
  const area = areaMatch ? parseInt(areaMatch[1], 10) : null;
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'Propiedad';
  const neighborhood = locationMatch ? locationMatch[0] : 'Montevideo';

  const pricePerM2 = price && area ? Math.round(price / area) : null;

  // Promedios aproximados por zona (USD/m²) — datos de mercado Uruguay 2025-2026
  const zoneAverages: Record<string, number> = {
    'Pocitos': 4200,
    'Punta Carretas': 4500,
    'Cordón': 3900,
    'Centro': 3200,
    'Malvín': 3600,
    'Buceo': 3800,
    'Villa Colón': 2200,
    'Lezica': 2100,
    'Parque Rodó': 3700,
    'Tres Cruces': 3400,
    'Carrasco': 4800,
    'default': 3500,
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
    price,
    area,
    pricePerM2,
    zoneAvg,
    verdict,
    score,
    neighborhood,
    source: isInfoCasas ? 'InfoCasas' : isML ? 'Mercado Libre' : 'Otro',
  };
}
