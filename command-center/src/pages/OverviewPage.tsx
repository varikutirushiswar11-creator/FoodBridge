import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Building2,
  CheckCircle2,
  Clock,
  Package,
  Scale,
  Truck,
  Users,
  Utensils,
  XCircle,
} from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { StatCard } from '../components/StatCard';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';

type DatePreset = 'today' | '7d' | '30d' | '90d' | 'custom';

export const OverviewPage: React.FC = () => {
  const { state } = useAdminAuth();
  const [preset, setPreset] = useState<DatePreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const filteredDonations = useMemo(() => {
    const now = new Date();
    let startMs = 0;
    let endMs = Infinity;

    if (preset === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      startMs = start.getTime();
    } else if (preset === '7d') {
      startMs = now.getTime() - 7 * 86400 * 1000;
    } else if (preset === '30d') {
      startMs = now.getTime() - 30 * 86400 * 1000;
    } else if (preset === '90d') {
      startMs = now.getTime() - 90 * 86400 * 1000;
    } else if (preset === 'custom') {
      if (customStart) startMs = new Date(customStart).getTime();
      if (customEnd) endMs = new Date(customEnd).getTime() + 86400 * 1000;
    }

    return state.donations.filter((d) => {
      const t = new Date(d.created_at).getTime();
      return t >= startMs && t <= endMs;
    });
  }, [state.donations, preset, customStart, customEnd]);

  const verifiedNgos = state.ngoProfiles.filter((n) => n.verification_status === 'VERIFIED').length;
  const availableCount = filteredDonations.filter((d) => d.status === 'AVAILABLE').length;
  const acceptedCount = filteredDonations.filter((d) =>
    ['ACCEPTED', 'VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS', 'PICKED_UP'].includes(d.status)
  ).length;
  const completedList = filteredDonations.filter((d) =>
    ['COMPLETED', 'DELIVERED'].includes(d.status)
  );
  const cancelledCount = filteredDonations.filter((d) => d.status === 'CANCELLED').length;
  const kgRedistributed = completedList.reduce((s, d) => s + Number(d.quantity_kg || 0), 0);
  const verifiedMeals = completedList.reduce((s, d) => s + Number(d.estimated_servings || 0), 0);

  const trendData = useMemo(() => {
    const map: Record<string, { date: string; donations: number; meals: number }> = {};
    filteredDonations.forEach((d) => {
      const label = new Date(d.created_at).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
      if (!map[label]) map[label] = { date: label, donations: 0, meals: 0 };
      map[label].donations += 1;
      map[label].meals += Number(d.estimated_servings || 0);
    });
    return Object.values(map).reverse();
  }, [filteredDonations]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B]">Global Operations Overview</h1>
          <p className="text-xs sm:text-sm text-[#5E6B62]">
            Live metrics queried directly from the shared FoodBridge PostgreSQL database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-white p-1 rounded-xl border border-[#E2EAE4]">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: '7d', label: '7d' },
                { id: '30d', label: '30d' },
                { id: '90d', label: '90d' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => setPreset(p.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  preset === p.id ? 'bg-[#075C27] text-white' : 'text-[#5E6B62]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {preset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2 py-1 text-xs rounded-lg border border-[#E2EAE4] bg-white"
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2 py-1 text-xs rounded-lg border border-[#E2EAE4] bg-white"
              />
            </div>
          )}
        </div>
      </div>

      {/* 11 Live KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
        <StatCard title="Registered Users" value={state.profiles.length} icon={Users} />
        <StatCard title="Active Donors" value={state.donorProfiles.length} icon={Utensils} />
        <StatCard title="Verified NGOs" value={verifiedNgos} icon={Building2} />
        <StatCard title="Volunteers" value={state.volunteerProfiles.length} icon={Truck} />
        <StatCard title="Total Donations" value={filteredDonations.length} icon={Package} />
        <StatCard title="Available" value={availableCount} icon={Clock} tone="amber" />
        <StatCard title="In Progress / Accepted" value={acceptedCount} icon={Clock} tone="amber" />
        <StatCard title="Completed" value={completedList.length} icon={CheckCircle2} />
        <StatCard title="Cancelled" value={cancelledCount} icon={XCircle} tone="red" />
        <StatCard title="Food Redistributed" value={`${kgRedistributed} kg`} icon={Scale} />
        <StatCard title="Verified Meals Served" value={verifiedMeals} icon={Utensils} />
      </div>

      {filteredDonations.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No database activity in selected range"
          description="Real-time donations, deliveries, and system events from FoodBridge will appear here automatically."
        />
      ) : (
        <div className="grid lg:grid-cols-3 gap-5">
          <div className="cc-card p-5 lg:col-span-2">
            <h2 className="text-sm font-bold text-[#17231B] mb-4">Activity Trend (Meals & Donations)</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#5E6B62' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#5E6B62' }} />
                  <Tooltip />
                  <Bar dataKey="meals" fill="#168A36" radius={[5, 5, 0, 0]} name="Meals" />
                  <Bar dataKey="donations" fill="#075C27" radius={[5, 5, 0, 0]} name="Donations" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="cc-card p-5">
            <h2 className="text-sm font-bold text-[#17231B] mb-3">Recent System Events</h2>
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {filteredDonations.slice(0, 6).map((d) => (
                <div
                  key={d.id}
                  className="p-2.5 rounded-xl bg-[#F6FAF7] border border-[#E2EAE4] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#17231B] truncate">{d.food_name}</p>
                    <p className="text-[#5E6B62] truncate">{d.donor_name}</p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
