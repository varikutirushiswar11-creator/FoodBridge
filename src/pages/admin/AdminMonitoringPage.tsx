import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Navigation,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  adminUpdateComplaint,
  adminUpdatePlatformSettings,
} from '../../services/foodbridgeService';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DeliveryMap } from '../../components/maps/DeliveryMap';
import {
  getGoogleMapsRouteUrl,
  getGoogleMapsViewUrl,
  isValidCoordinates,
} from '../../utils/geo';
import type { ComplaintStatus } from '../../types';

export const AdminMonitoringPage: React.FC = () => {
  const { db, refreshDb } = useAuth();
  const [otpMinutes, setOtpMinutes] = useState(
    String(db.platformSettings.otp_expiry_minutes)
  );
  const [rewardPts, setRewardPts] = useState(
    String(db.platformSettings.volunteer_reward_points_per_delivery)
  );
  const [savedSettings, setSavedSettings] = useState(false);
  const [liveSyncEnabled, setLiveSyncEnabled] = useState(true);

  useEffect(() => {
    if (!liveSyncEnabled) return;
    const id = setInterval(() => {
      void refreshDb();
    }, 10000);
    return () => clearInterval(id);
  }, [liveSyncEnabled, refreshDb]);

  const activeRoutes = db.donations.filter((d) =>
    ['AVAILABLE', 'ACCEPTED', 'VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS', 'PICKED_UP'].includes(
      d.status
    )
  );
  const primaryRoute = activeRoutes[0];
  const activeTask = primaryRoute
    ? db.volunteerTasks.find((t) => t.donation_id === primaryRoute.id && t.status !== 'CANCELLED')
    : undefined;
  const activeVolunteer = activeTask
    ? db.volunteerProfiles.find((v) => v.user_id === activeTask.volunteer_id)
    : db.volunteerProfiles.find((v) =>
        isValidCoordinates(v.current_latitude, v.current_longitude)
      );

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminUpdatePlatformSettings({
      ...db.platformSettings,
      otp_expiry_minutes: Number(otpMinutes),
      volunteer_reward_points_per_delivery: Number(rewardPts),
    });
    await refreshDb();
    setSavedSettings(true);
    setTimeout(() => setSavedSettings(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B]">
          Donation Monitoring, Complaints & Settings
        </h1>
        <p className="text-sm text-[#68746C]">
          Track all live donations, verify realtime Google Maps locations, and resolve safety complaints.
        </p>
      </div>

      {/* Realtime Google Maps Location & Live Tracking */}
      <div className="fb-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#168A36]" />
            <h2 className="text-base font-bold text-[#17231B]">
              Realtime User Locations & Google Maps Tracking
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLiveSyncEnabled((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                liveSyncEnabled
                  ? 'bg-[#E6F5E9] text-[#075C27] border-[#CBE7D1]'
                  : 'bg-[#F7FAF8] text-[#68746C] border-[#E4EBE5]'
              }`}
            >
              {liveSyncEnabled ? 'Live Auto-Refresh: ON (10s)' : 'Live Auto-Refresh: OFF'}
            </button>
            <button
              type="button"
              onClick={() => void refreshDb()}
              className="fb-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync Now</span>
            </button>
          </div>
        </div>

        {primaryRoute && isValidCoordinates(primaryRoute.pickup_latitude, primaryRoute.pickup_longitude) && (
          <DeliveryMap
            height="240px"
            pickup={{
              lat: primaryRoute.pickup_latitude,
              lng: primaryRoute.pickup_longitude,
              label: `${primaryRoute.donor_name} (${primaryRoute.food_name})`,
            }}
            delivery={
              isValidCoordinates(primaryRoute.accepted_ngo_lat, primaryRoute.accepted_ngo_lng)
                ? {
                    lat: primaryRoute.accepted_ngo_lat!,
                    lng: primaryRoute.accepted_ngo_lng!,
                    label: primaryRoute.accepted_ngo_name || 'NGO',
                  }
                : undefined
            }
            volunteer={
              activeVolunteer &&
              isValidCoordinates(activeVolunteer.current_latitude, activeVolunteer.current_longitude)
                ? {
                    lat: activeVolunteer.current_latitude!,
                    lng: activeVolunteer.current_longitude!,
                    label: 'Volunteer Live GPS',
                  }
                : undefined
            }
          />
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7FAF8] text-[#68746C] uppercase border-b border-[#E4EBE5]">
              <tr>
                <th className="px-3 py-2">User / Role</th>
                <th className="px-3 py-2">Location Status</th>
                <th className="px-3 py-2">Coordinates</th>
                <th className="px-3 py-2 text-right">Google Maps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4EBE5]">
              {db.donorProfiles.map((d) => {
                const prof = db.profiles.find((p) => p.id === d.user_id);
                const valid = isValidCoordinates(d.latitude, d.longitude);
                return (
                  <tr key={d.id}>
                    <td className="px-3 py-2 font-semibold text-[#17231B]">
                      {d.business_name} <span className="text-[#68746C] font-normal">(DONOR · {prof?.full_name || 'User'})</span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${valid ? 'bg-[#E6F5E9] text-[#075C27]' : 'bg-[#FDECEC] text-[#DC4545]'}`}>
                        {valid ? 'Verified Coordinates' : 'Invalid / Missing'}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[#68746C]">
                      {valid ? `${d.latitude.toFixed(5)}, ${d.longitude.toFixed(5)}` : '—'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {valid && (
                        <a
                          href={getGoogleMapsViewUrl(d.latitude, d.longitude)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#168A36] font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          <span>Open Google Maps</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
              {db.volunteerProfiles.map((v) => {
                const prof = db.profiles.find((p) => p.id === v.user_id);
                const valid = isValidCoordinates(v.current_latitude, v.current_longitude);
                return (
                  <tr key={v.id}>
                    <td className="px-3 py-2 font-semibold text-[#17231B]">
                      {prof?.full_name || 'Volunteer'} <span className="text-[#68746C] font-normal">(VOLUNTEER · {v.vehicle_type})</span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${valid ? 'bg-[#E6F5E9] text-[#075C27]' : 'bg-[#FFF5E5] text-[#B87300]'}`}>
                        {valid ? 'Live GPS Active' : 'Awaiting GPS'}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[#68746C]">
                      {valid ? `${v.current_latitude!.toFixed(5)}, ${v.current_longitude!.toFixed(5)}` : '—'}
                    </td>
                    <td className="px-3 py-2 text-right space-x-2">
                      {valid && (
                        <a
                          href={getGoogleMapsViewUrl(v.current_latitude!, v.current_longitude!)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#168A36] font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          <span>Track Live</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {valid && primaryRoute && isValidCoordinates(primaryRoute.pickup_latitude, primaryRoute.pickup_longitude) && (
                        <a
                          href={getGoogleMapsRouteUrl(
                            v.current_latitude!,
                            v.current_longitude!,
                            primaryRoute.pickup_latitude,
                            primaryRoute.pickup_longitude
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#075C27] font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          <Navigation className="w-3 h-3" />
                          <span>Route</span>
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* All Donations Table */}
      <div className="fb-card p-5 space-y-3">
        <h2 className="text-base font-bold text-[#17231B]">All Platform Donations</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#F7FAF8] text-xs text-[#68746C] uppercase">
              <tr>
                <th className="px-3 py-2.5">Food</th>
                <th className="px-3 py-2.5">Donor</th>
                <th className="px-3 py-2.5">NGO</th>
                <th className="px-3 py-2.5">Servings</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4EBE5]">
              {db.donations.map((d) => (
                <tr key={d.id}>
                  <td className="px-3 py-2.5 font-semibold text-[#17231B]">{d.food_name}</td>
                  <td className="px-3 py-2.5 text-[#68746C]">{d.donor_name}</td>
                  <td className="px-3 py-2.5 text-[#68746C]">{d.accepted_ngo_name || '—'}</td>
                  <td className="px-3 py-2.5">{d.estimated_servings}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={d.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Complaints */}
      <div className="fb-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#F5A623]" />
          <h2 className="text-base font-bold text-[#17231B]">
            Complaints & Safety Reports ({db.complaints.length})
          </h2>
        </div>
        <div className="space-y-3">
          {db.complaints.map((c) => (
            <div
              key={c.id}
              className="p-4 rounded-xl border border-[#E4EBE5] bg-[#F7FAF8] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#17231B]">{c.reason}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-[#E4EBE5]">
                    {c.status}
                  </span>
                </div>
                <p className="text-xs text-[#68746C] mt-1">
                  By {c.reporter_name} {c.food_name ? `· ${c.food_name}` : ''}
                </p>
                <p className="text-xs text-[#17231B] mt-1">{c.description}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                {(['INVESTIGATING', 'RESOLVED', 'DISMISSED'] as ComplaintStatus[]).map((st) => (
                  <button
                    key={st}
                    onClick={async () => {
                      await adminUpdateComplaint(c.id, st, `Marked ${st} by Admin`);
                      await refreshDb();
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                      c.status === st
                        ? 'bg-[#075C27] text-white border-[#075C27]'
                        : 'bg-white text-[#68746C] border-[#E4EBE5]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Platform Settings */}
      <form onSubmit={handleSaveSettings} className="fb-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#168A36]" />
          <h2 className="text-base font-bold text-[#17231B]">Platform Settings</h2>
        </div>
        {savedSettings && (
          <div className="p-2.5 rounded-xl bg-[#E6F5E9] text-[#075C27] text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Platform settings saved.</span>
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Delivery OTP Expiry (Minutes)
            </label>
            <input
              type="number"
              min="5"
              max="120"
              value={otpMinutes}
              onChange={(e) => setOtpMinutes(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Volunteer Reward Points per Delivery
            </label>
            <input
              type="number"
              min="10"
              max="500"
              value={rewardPts}
              onChange={(e) => setRewardPts(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
            />
          </div>
        </div>
        <button type="submit" className="fb-btn-primary px-5 py-2 text-xs">
          Save Platform Configuration
        </button>
      </form>
    </div>
  );
};
