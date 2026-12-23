import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Lock, Map as MapIcon } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import type { Donation } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export const LiveMapPage: React.FC = () => {
  const { state, hasPermission } = useAdminAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [selected, setSelected] = useState<Donation | null>(null);

  const canViewPrecise = hasPermission('can_view_precise_locations');

  // Round coordinates to ~1.1km grid if staff lacks precise location permission
  const maskCoord = (val: number) => (canViewPrecise ? val : Math.round(val * 100) / 100);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current, { center: [12.9716, 77.5946], zoom: 12 });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const makeIcon = (bg: string, label: string) =>
      L.divIcon({
        className: 'cc-map-pin',
        html: `<div style="background:${bg};color:#fff;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,0.3);">${label}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

    const bounds: [number, number][] = [];

    // Verified NGOs
    state.ngoProfiles
      .filter((n) => n.verification_status === 'VERIFIED' && n.latitude && n.longitude)
      .forEach((n) => {
        const lat = maskCoord(n.latitude!);
        const lng = maskCoord(n.longitude!);
        bounds.push([lat, lng]);
        L.marker([lat, lng], { icon: makeIcon('#075C27', 'N') })
          .addTo(map)
          .bindPopup(`<strong>NGO:</strong> ${n.organisation_name}`);
      });

    // Active Donations & Routes
    state.donations
      .filter((d) => !['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(d.status))
      .forEach((d) => {
        const lat = maskCoord(d.pickup_latitude);
        const lng = maskCoord(d.pickup_longitude);
        bounds.push([lat, lng]);
        const marker = L.marker([lat, lng], { icon: makeIcon('#168A36', 'D') }).addTo(map);
        marker.on('click', () => setSelected(d));
        marker.bindPopup(`<strong>${d.food_name}</strong><br/>${d.status}`);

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

    // Consented Active Volunteers ONLY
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

    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [32, 32] });
    }

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [state.ngoProfiles, state.donations, state.volunteerProfiles, canViewPrecise]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
            <MapIcon className="w-6 h-6 text-[#168A36]" />
            <span>Live Operations Map</span>
          </h1>
          <p className="text-xs text-[#5E6B62]">
            Shows active donations, verified NGOs, and only volunteers with explicit tracking
            consent.
          </p>
        </div>

        {!canViewPrecise && (
          <div className="px-3 py-1.5 rounded-lg bg-[#FFF5E5] text-[#B87300] text-xs inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>Approximate coordinates only (no precise location permission)</span>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div
          ref={containerRef}
          className="lg:col-span-2 h-[440px] rounded-xl border border-[#E2EAE4] overflow-hidden z-0"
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
              Click any green donation pin on the map to inspect its route and status.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
