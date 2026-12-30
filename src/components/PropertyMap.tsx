import { MapContainer, TileLayer, Marker, Popup, Circle, CircleMarker } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { httpsUrl } from '../lib/market.ts';

delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const subjectIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-orange.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

interface Point {
  lat: number;
  lng: number;
  title: string;
  group?: 1 | 2 | 3;
  url?: string;
  image?: string | null;
  price?: number | null;
  area?: number | null;
  source?: string;
}

const COLORS = { 1: '#0D9488', 2: '#1D4ED8', 3: '#94A3B8' };
const GROUP_NAME = { 1: 'Muy similar', 2: 'Útil', 3: 'Referencia' };

interface Props {
  center: [number, number] | null;
  neighborhood: string;
  points?: Point[];
  radiusKm?: number;
  subjectImage?: string | null;
  subjectUrl?: string;
  subjectTitle?: string;
  subjectPrice?: number | null;
  subjectArea?: number | null;
}

function money(value: number | null | undefined) {
  if (value == null) return null;
  return `USD ${value.toLocaleString('es-UY')}`;
}

function Bubble({
  title,
  image,
  url,
  price,
  area,
  source,
  kicker,
}: {
  title: string;
  image?: string | null;
  url?: string;
  price?: number | null;
  area?: number | null;
  source?: string;
  kicker: string;
}) {
  const bits = [money(price), area ? `${area} m²` : null].filter(Boolean).join(' · ');
  const photo = httpsUrl(image);
  const link = httpsUrl(url);
  return (
    <div className="w-[210px]">
      {photo ? (
        <img src={photo} alt="" className="w-full h-28 object-cover rounded-lg bg-gray-100" />
      ) : (
        <div className="w-full h-16 rounded-lg bg-gray-100 text-xs text-gray-400 flex items-center justify-center">Sin foto</div>
      )}
      <div className="mt-2 text-[11px] text-[#0D9488]">{kicker}{source ? ` · ${source}` : ''}</div>
      <div className="text-sm font-semibold text-[#134E4A] leading-snug">{title}</div>
      {bits && <div className="text-xs text-gray-600 mt-1">{bits}</div>}
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className="inline-block mt-2 text-xs font-medium text-[#F97316]">
          Abrir aviso
        </a>
      )}
    </div>
  );
}

export function PropertyMap({ center, neighborhood, points = [], radiusKm = 1, subjectImage, subjectUrl, subjectTitle, subjectPrice, subjectArea }: Props) {
  if (!center) {
    return (
      <div className="bg-white rounded-2xl shadow-sm p-5 mb-6 text-sm text-gray-600">
        Esta ficha no trae coordenadas. No se dibuja el mapa para no ubicarla en un punto inventado.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-6">
      <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
        <h2 className="font-semibold text-[#134E4A]">Mapa de la zona</h2>
        <span className="text-xs text-gray-500">Radio {radiusKm} km · {neighborhood}</span>
      </div>
      <div style={{ height: 360 }}>
        <MapContainer center={center} zoom={15} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={center} icon={subjectIcon}>
            <Popup className="casasmatch-popup" minWidth={230} maxWidth={250}>
              <Bubble
                kicker="Publicación analizada"
                title={subjectTitle || neighborhood}
                image={subjectImage}
                url={subjectUrl}
                price={subjectPrice}
                area={subjectArea}
              />
            </Popup>
          </Marker>
          <Circle
            center={center}
            radius={radiusKm * 1000}
            pathOptions={{ color: '#0D9488', fillColor: '#0D9488', fillOpacity: 0.08, weight: 1 }}
          />
          {points.map((point) => {
            const color = COLORS[point.group || 3];
            return (
            <CircleMarker
              key={`${point.url || point.title}-${point.lat}-${point.lng}`}
              center={[point.lat, point.lng]}
              radius={point.group === 1 ? 7 : 5}
              pathOptions={{ color, fillColor: color, fillOpacity: 0.9 }}
            >
              <Popup className="casasmatch-popup" minWidth={230} maxWidth={250}>
                <Bubble
                  kicker={GROUP_NAME[point.group || 3]}
                  title={point.title}
                  image={point.image}
                  url={point.url}
                  price={point.price}
                  area={point.area}
                  source={point.source}
                />
              </Popup>
            </CircleMarker>
            );
          })}
        </MapContainer>
      </div>
      <p className="px-5 py-2 text-xs text-gray-400">
        Tocá un punto para ver la foto y abrir el aviso. Verde: muy similar. Azul: útil. Gris: referencia.
      </p>
    </div>
  );
}
