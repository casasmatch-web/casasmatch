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

    const comparables = await fetchComparablesFromNextData(base);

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

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLon/2)**2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

async function fetchComparablesFromNextData(subject: any) {
  const slugMap: Record<string, string> = {
    'Malvín': 'malvin', 'Villa Colón': 'villa-colon', 'Punta Carretas': 'punta-carretas',
    'Parque Rodó': 'parque-rodo', 'Cordón': 'cordon', 'Pocitos Nuevo': 'pocitos',
    'Buceo': 'bucero', 'Pocitos': 'pocitos', 'Centro': 'centro', 'Carrasco': 'carrasco',
  };

  const neighborhood = subject.neighborhood || 'Malvín';
  const slug = slugMap[neighborhood] || neighborhood.toLowerCase().replace(/\s+/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '') || 'malvin';
  const searchUrl = `https://www.infocasas.com.uy/venta/apartamentos/montevideo/${slug}`;

  try {
    const res = await fetch(searchUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'text/html' },
    });
    if (!res.ok) return [];

    const html = await res.text();
    const next = extractNextData(html);
    if (!next) return [];

    const listings = next?.props?.pageProps?.fetchResult?.searchFast?.data || [];

    const subjectPrice = subject.price || 0;
    const subjectArea = subject.area || 0;
    const subjectBeds = subject.bedrooms || 0;
    const subjectLat = subject.lat;
    const subjectLng = subject.lng;

    const scored = listings.map((item: any) => {
      const price = Number(item.price_amount_usd || item.price?.amount || 0);
      const area = Number(item.m2 || item.m2Built || item.m2apto || 0);
      const beds = Number(item.bedrooms || item.rooms || 0);
      const lat = item.latitude;
      const lng = item.longitude;

      let score = 50;
      let distanceKm: number | null = null;

      // Distancia (máx 3 km)
      if (subjectLat && subjectLng && lat && lng) {
        distanceKm = haversineKm(subjectLat, subjectLng, lat, lng);
        if (distanceKm > 3) return null;
        if (distanceKm <= 1) score += 25;
        else if (distanceKm <= 2) score += 12;
        else score += 4;
      }

      // Precio: ±15% (ej. 80k → 68k–92k)
      if (subjectPrice && price) {
        const ratio = price / subjectPrice;
        if (ratio < 0.85 || ratio > 1.15) return null;
        if (ratio >= 0.92 && ratio <= 1.08) score += 25;
        else score += 10;
      }

      // Metraje: ±25%
      if (subjectArea && area) {
        const ratio = area / subjectArea;
        if (ratio < 0.75 || ratio > 1.3) return null;
        if (ratio >= 0.9 && ratio <= 1.1) score += 15;
        else score += 6;
      }

      // Dormitorios
      if (subjectBeds && beds) {
        if (beds === subjectBeds) score += 12;
        else if (Math.abs(beds - subjectBeds) === 1) score += 4;
        else return null;
      }

      const img = item.img || (Array.isArray(item.images) && item.images[0]?.url) || null;
      const link = item.link || null;
      const fullUrl = link ? (link.startsWith('http') ? link : `https://www.infocasas.com.uy${link}`) : null;

      return {
        title: (item.title || 'Apartamento').slice(0, 70),
        price,
        area,
        bedrooms: beds || null,
        pricePerM2: area && price ? Math.round(price / area) : 0,
        similarity: Math.min(98, score),
        url: fullUrl,
        image: img,
        distanceKm: distanceKm ? Math.round(distanceKm * 10) / 10 : null,
      };
    }).filter(Boolean);

    return scored.sort((a: any, b: any) => b.similarity - a.similarity).slice(0, 8);
  } catch {
    return [];
  }
}

function extractPropertyData(html: string, url: string) {
  const isInfoCasas = url.includes('infocasas');
  const isML = url.includes('mercadolibre');

  const next = extractNextData(html);
  const listing = next?.props?.pageProps?.fetchResult?.property || {};

  const priceMatch = html.match(/U\$S\s*([\d.]+)/i);
  const areaMatch = html.match(/(\d+)\s*m²/i);
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);

  let neighborhood = 'Montevideo';
  const locs = listing.locations;
  if (locs?.neighborhood?.name) neighborhood = locs.neighborhood.name;
  else {
    const locMatch = html.match(/(Pocitos|Malvín|Cordón|Centro|Villa Colón|Lezica|Buceo|Punta Carretas|Carrasco|Parque Rodó)/i);
    if (locMatch) neighborhood = locMatch[1];
  }

  const imageMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);

  const price = listing.price_amount_usd || listing.price?.amount || (priceMatch ? parseFloat(priceMatch[1].replace(/\./g, '')) : null);
  const area = listing.m2 || listing.m2Built || (areaMatch ? parseInt(areaMatch[1], 10) : null);
  const bedrooms = listing.bedrooms || listing.rooms || null;
  const title = listing.title || (titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'Propiedad');
  const image = listing.img || imageMatch?.[1] || null;
  const lat = listing.latitude || null;
  const lng = listing.longitude || null;

  const pricePerM2 = price && area ? Math.round(Number(price) / Number(area)) : null;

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
    price: price ? Number(price) : null,
    area: area ? Number(area) : null,
    bedrooms,
    pricePerM2,
    zoneAvg,
    verdict,
    score,
    neighborhood,
    image,
    lat,
    lng,
    source: isInfoCasas ? 'InfoCasas' : isML ? 'Mercado Libre' : 'Otro',
  };
}
