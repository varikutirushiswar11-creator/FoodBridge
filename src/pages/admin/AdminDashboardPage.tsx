import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import {
  Building2,
  Clock,
  Package,
  Scale,
  Users,
  Utensils,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { StatCard } from '../../components/common/StatCard';
import { EmptyState } from '../../components/common/EmptyState';

const CHART_COLORS = ['#075C27', '#168A36', '#3CA858', '#74C788', '#A8DEB4', '#F5A623', '#68746C'];

export const AdminDashboardPage: React.FC = () => {
  const { db } = useAuth();
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d'>('30d');

  const cutoffMs = useMemo(() => {
    const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 90;
    return Date.now() - days * 86400 * 1000;
  }, [dateRange]);

  const filteredDonations = useMemo(
    () => db.donations.filter((d) => new Date(d.created_at).getTime() >= cutoffMs),
    [db.donations, cutoffMs]
  );

  const verifiedNgos = db.ngoProfiles.filter((n) => n.verification_status === 'VERIFIED').length;
  const pendingNgos = db.ngoProfiles.filter((n) => n.verification_status === 'PENDING').length;
  const totalFoodKg = filteredDonations
    .filter((d) => d.status !== 'CANCELLED')
    .reduce((sum, d) => sum + d.quantity_kg, 0);
  const totalMeals = filteredDonations
    .filter((d) => d.status !== 'CANCELLED')
    .reduce((sum, d) => sum + d.estimated_servings, 0);

  const categoryData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredDonations.forEach((d) => {
      counts[d.food_category] = (counts[d.food_category] || 0) + d.estimated_servings;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredDonations]);

  const dailyTrendData = useMemo(() => {
    const map: Record<string, { date: string; donations: number; meals: number }> = {};
    filteredDonations.forEach((d) => {
      const label = new Date(d.created_at).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
      if (!map[label]) map[label] = { date: label, donations: 0, meals: 0 };
      map[label].donations += 1;
      map[label].meals += d.estimated_servings;
    });
    return Object.values(map).reverse();
  }, [filteredDonations]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B]">Admin Analytics & Overview</h1>
          <p className="text-sm text-[#68746C]">
            Real-time platform metrics computed directly from database records.
          </p>
        </div>
        <div className="flex gap-1.5 bg-white p-1 rounded-xl border border-[#E4EBE5] self-start">
          {([
            { id: '7d', label: 'Last 7d' },
            { id: '30d', label: 'Last 30d' },
            { id: '90d', label: 'Last 90d' },
          ] as const).map((f) => (
            <button
              key={f.id}
              onClick={() => setDateRange(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                dateRange === f.id ? 'bg-[#075C27] text-white' : 'text-[#68746C]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
        <StatCard title="Registered Users" value={db.profiles.length} icon={Users} />
        <StatCard title="Verified NGOs" value={verifiedNgos} icon={Building2} />
        <StatCard
          title="Pending Verifications"
          value={pendingNgos}
          icon={Clock}
          tone="amber"
        />
        <StatCard title="Total Donations" value={filteredDonations.length} icon={Package} />
        <StatCard title="Food Saved (kg)" value={`${totalFoodKg} kg`} icon={Scale} />
        <StatCard title="Meals Shared" value={totalMeals} icon={Utensils} />
      </div>

      {/* Charts or Empty State */}
      {filteredDonations.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No platform activity available yet."
          description="Analytics charts will populate automatically once donors create donations and NGOs accept them."
        />
      ) : (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="fb-card p-5">
            <h2 className="text-base font-bold text-[#17231B] mb-4">
              Meals Distributed Trend
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4EBE5" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#68746C' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#68746C' }} />
                  <Tooltip />
                  <Bar dataKey="meals" fill="#168A36" radius={[6, 6, 0, 0]} name="Meals" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="fb-card p-5">
            <h2 className="text-base font-bold text-[#17231B] mb-4">
              Servings by Food Category
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label={({ name, value }) => `${name} (${value})`}
                  >
                    {categoryData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
