import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

interface MapPoint {
  lat: number;
  lng: number;
  label: string;
  color?: string;
}

interface DeliveryMapProps {
  pickup: MapPoint;
  delivery?: MapPoint;
  volunteer?: MapPoint;
  height?: string;
}

export const DeliveryMap: React.FC<DeliveryMapProps> = ({
  pickup,
  delivery,
  volunteer,
  height = '260px',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current, {
      center: [pickup.lat, pickup.lng],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const points: [number, number][] = [[pickup.lat, pickup.lng]];

    const createDotIcon = (bg: string, text: string) =>
      L.divIcon({
        className: 'custom-fb-pin',
        html: `<div style="background:${bg};color:#fff;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${text}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

    L.marker([pickup.lat, pickup.lng], { icon: createDotIcon('#168A36', 'P') })
      .addTo(map)
      .bindPopup(`<strong>Pickup:</strong> ${pickup.label}`);

    if (delivery) {
      points.push([delivery.lat, delivery.lng]);
      L.marker([delivery.lat, delivery.lng], { icon: createDotIcon('#075C27', 'D') })
        .addTo(map)
        .bindPopup(`<strong>Delivery:</strong> ${delivery.label}`);

      L.polyline(
        [
          [pickup.lat, pickup.lng],
          [delivery.lat, delivery.lng],
        ],
        { color: '#168A36', weight: 4, dashArray: '8 6', opacity: 0.85 }
      ).addTo(map);
    }

    if (volunteer) {
      points.push([volunteer.lat, volunteer.lng]);
      L.marker([volunteer.lat, volunteer.lng], { icon: createDotIcon('#F5A623', 'V') })
        .addTo(map)
        .bindPopup(`<strong>You:</strong> ${volunteer.label}`);
    }

    if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [36, 36] });
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [pickup.lat, pickup.lng, pickup.label, delivery?.lat, delivery?.lng, delivery?.label, volunteer?.lat, volunteer?.lng, volunteer?.label]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full rounded-xl overflow-hidden border border-[#E4EBE5] z-0"
    />
  );
};
