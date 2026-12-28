import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect } from 'react';

// Fix default icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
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

interface Props {
  center: [number, number];
  neighborhood: string;
  radiusKm?: number;
}

export function PropertyMap({ center, neighborhood, radiusKm = 1 }: Props) {
  useEffect(() => {
    // nothing for now
  }, []);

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
            <Popup>
              <strong>Propiedad analizada</strong><br />
              {neighborhood}
            </Popup>
          </Marker>
          <Circle
            center={center}
            radius={radiusKm * 1000}
            pathOptions={{ color: '#0D9488', fillColor: '#0D9488', fillOpacity: 0.08, weight: 1 }}
          />
        </MapContainer>
      </div>
      <p className="px-5 py-2 text-xs text-gray-400">
        Mapa gratuito con OpenStreetMap. El círculo marca el radio de 1 km.
      </p>
    </div>
  );
}
