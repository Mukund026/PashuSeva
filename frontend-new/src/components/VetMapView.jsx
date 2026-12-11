import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default marker icon paths under Vite bundler
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png'
});

export default function VetMapView({ veterinarians = [], center = [18.5204, 73.8567], selectedVet = null }) {
  const mapDivRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);

  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;
    const map = L.map(mapDivRef.current).setView(center, 10);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const validCoords = [];

    for (const vet of veterinarians) {
      const coords = vet.location?.coordinates;
      if (!Array.isArray(coords) || (coords[0] === 0 && coords[1] === 0)) continue;
      const lat = coords[1];
      const lng = coords[0];
      validCoords.push([lat, lng]);

      const marker = L.marker([lat, lng]).addTo(layer);
      marker.bindPopup(`
        <div style="font-family:sans-serif;min-width:180px;">
          <strong>${vet.clinicName}</strong><br/>
          <span>${vet.fullName} (${vet.practiceType})</span><br/>
          <span>${vet.village}, ${vet.district}</span><br/>
          <a href="tel:${vet.phone}">Call: ${vet.phone}</a>
        </div>
      `);
    }

    if (selectedVet?.location?.coordinates && (selectedVet.location.coordinates[0] !== 0 || selectedVet.location.coordinates[1] !== 0)) {
      map.setView([selectedVet.location.coordinates[1], selectedVet.location.coordinates[0]], 13);
    } else if (validCoords.length > 0) {
      map.fitBounds(L.latLngBounds(validCoords), { padding: [30, 30], maxZoom: 12 });
    }
  }, [veterinarians, selectedVet]);

  return (
    <div className="w-full h-72 sm:h-80 rounded-2xl overflow-hidden border border-stone-200 bg-stone-100">
      <div ref={mapDivRef} className="w-full h-full" />
    </div>
  );
}
