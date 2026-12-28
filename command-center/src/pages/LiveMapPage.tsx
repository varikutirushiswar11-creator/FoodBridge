import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Lock, Map as MapIcon, MapPin } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import type { Donation } from '../types';
import { StatusBadge } from '../components/StatusBadge';

const AP_HUBS = [
  { id: 'all-ap', label: 'All Andhra Pradesh', lat: 15.9129, lng: 79.74, zoom: 7 },
  { id: 'vijayawada', label: 'Vijayawada / Amaravati', lat: 16.5062, lng: 80.648, zoom: 12 },
  { id: 'visakhapatnam', label: 'Visakhapatnam', lat: 17.6868, lng: 83.2185, zoom: 12 },
  { id: 'tirupati', label: 'Tirupati', lat: 13.6288, lng: 79.4192, zoom: 12 },
  { id: 'guntur', label: 'Guntur', lat: 16.3067, lng: 80.4365, zoom: 12 },
  { id: 'kakinada', label: 'Kakinada', lat: 16.9891, lng: 82.2475, zoom: 12 },
  { id: 'rajahmundry', label: 'Rajahmundry', lat: 17.0005, lng: 81.804, zoom: 12 },
  { id: 'nellore', label: 'Nellore', lat: 14.4426, lng: 79.9865, zoom: 12 },
  { id: 'kurnool', label: 'Kurnool', lat: 15.8281, lng: 78.0373, zoom: 12 },
  { id: 'anantapur', label: 'Anantapur', lat: 14.6819, lng: 77.6006, zoom: 12 },
];

export const LiveMapPage: React.FC = () => {
  const { state, hasPermission } = useAdminAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [selected, setSelected] = useState<Donation | null>(null);
  const [selectedHub, setSelectedHub] = useState<string>('all-ap');
  const [showNgos, setShowNgos] = useState(true);
  const [showDonations, setShowDonations] = useState(true);
  const [showVolunteers, setShowVolunteers] = useState(true);

  const canViewPrecise = hasPermission('can_view_precise_locations');
  const maskCoord = (val: number) => (canViewPrecise ? val : Math.round(val * 100) / 100);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const hub = AP_HUBS.find((h) => h.id === selectedHub) || AP_HUBS[0];
    const map = L.map(containerRef.current, { center: [hub.lat, hub.lng], zoom: hub.zoom });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const makeIcon = (bg: string, label: string) =>
      L.divIcon({
        className: 'cc-map-pin',
        html: `<div style="background:${bg};color:#fff;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${label}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

    const bounds: [number, number][] = [];

    if (showNgos) {
      state.ngoProfiles
        .filter((n) => n.verification_status === 'VERIFIED' && n.latitude && n.longitude)
        .forEach((n) => {
          const lat = maskCoord(n.latitude!);
          const lng = maskCoord(n.longitude!);
          bounds.push([lat, lng]);
          L.marker([lat, lng], { icon: makeIcon('#075C27', 'N') })
            .addTo(map)
            .bindPopup(`<strong>NGO:</strong> ${n.organisation_name}<br/>${n.full_address}`);
        });
    }

    if (showDonations) {
      state.donations
        .filter((d) => !['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(d.status))
        .forEach((d) => {
          const lat = maskCoord(d.pickup_latitude);
          const lng = maskCoord(d.pickup_longitude);
          bounds.push([lat, lng]);
          const marker = L.marker([lat, lng], { icon: makeIcon('#168A36', 'D') }).addTo(map);
          marker.on('click', () => setSelected(d));
          marker.bindPopup(`<strong>${d.food_name}</strong><br/>${d.status} · ${d.quantity_kg} kg`);

          if (d.accepted_ngo_lat && d.accepted_ngo_lng) {
            L.polyline(
              [
                [lat, lng],
                [maskCoord(d.accepted_ngo_lat), maskCoord(d.accepted_ngo_lng)],
              ],
              { color: '#168A36', weight: 3, dashArray: '6 5' }
            ).addTo(map);
          }
        });
    }

    if (showVolunteers) {
      state.volunteerProfiles
        .filter((v) => v.is_available && v.tracking_consent && v.current_latitude && v.current_longitude)
        .forEach((v) => {
          const lat = maskCoord(v.current_latitude!);
          const lng = maskCoord(v.current_longitude!);
          bounds.push([lat, lng]);
          L.marker([lat, lng], { icon: makeIcon('#F5A623', 'V') })
            .addTo(map)
            .bindPopup(`<strong>Volunteer (${v.vehicle_type})</strong>`);
        });
    }

    if (selectedHub === 'all-ap' && bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 11 });
    }

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [
    state.ngoProfiles,
    state.donations,
    state.volunteerProfiles,
    canViewPrecise,
    selectedHub,
    showNgos,
    showDonations,
    showVolunteers,
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
            <MapIcon className="w-6 h-6 text-[#168A36]" />
            <span>Andhra Pradesh Live Operations Map</span>
          </h1>
          <p className="text-xs text-[#5E6B62]">
            Real-time view of active donations, verified NGOs, and consented volunteers across
            Andhra Pradesh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-[#E2EAE4]">
            <MapPin className="w-3.5 h-3.5 text-[#168A36]" />
            <select
              value={selectedHub}
              onChange={(e) => setSelectedHub(e.target.value)}
              className="text-xs font-semibold text-[#17231B] bg-transparent focus:outline-none"
              aria-label="Select Andhra Pradesh city or region"
            >
              {AP_HUBS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>
          </div>

          {!canViewPrecise && (
            <div className="px-3 py-1.5 rounded-xl bg-[#FFF5E5] text-[#B87300] text-xs inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>Approximate grid</span>
            </div>
          )}
        </div>
      </div>

      {/* Layer Filters & Legend */}
      <div className="cc-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={showDonations}
              onChange={(e) => setShowDonations(e.target.checked)}
              className="accent-[#168A36]"
            />
            <span className="w-4 h-4 rounded-full bg-[#168A36] text-white text-[10px] font-bold inline-flex items-center justify-center">
              D
            </span>
            <span>Active Donations</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={showNgos}
              onChange={(e) => setShowNgos(e.target.checked)}
              className="accent-[#075C27]"
            />
            <span className="w-4 h-4 rounded-full bg-[#075C27] text-white text-[10px] font-bold inline-flex items-center justify-center">
              N
            </span>
            <span>Verified NGOs</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={showVolunteers}
              onChange={(e) => setShowVolunteers(e.target.checked)}
              className="accent-[#F5A623]"
            />
            <span className="w-4 h-4 rounded-full bg-[#F5A623] text-white text-[10px] font-bold inline-flex items-center justify-center">
              V
            </span>
            <span>Consented Volunteers</span>
          </label>
        </div>
        <span className="text-[11px] text-[#5E6B62]">
          Dashed green line = Pickup → Delivery Route
        </span>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div
          ref={containerRef}
          className="lg:col-span-2 h-[460px] rounded-xl border border-[#E2EAE4] overflow-hidden z-0"
        />

        <div className="cc-card p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#17231B]">Selected Donation</h2>
          {selected ? (
            <div className="space-y-2 text-xs">
              <StatusBadge status={selected.status} />
              <p className="text-sm font-bold text-[#17231B]">{selected.food_name}</p>
              <p className="text-[#5E6B62]">
                <strong>Donor:</strong> {selected.donor_name}
              </p>
              <p className="text-[#5E6B62]">
                <strong>NGO:</strong> {selected.accepted_ngo_name || 'Unassigned'}
              </p>
              <p className="text-[#5E6B62]">
                <strong>Quantity:</strong> {selected.quantity_kg} kg ({selected.estimated_servings}{' '}
                servings)
              </p>
              {canViewPrecise && (
                <p className="text-[#5E6B62]">
                  <strong>Address:</strong> {selected.pickup_address}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#5E6B62]">
              Click any green donation pin on the Andhra Pradesh map to inspect its route and
              status, or use the city selector above to jump to Vijayawada, Visakhapatnam, Tirupati,
              or other districts.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
