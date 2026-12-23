import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { BarChart3, Download, Printer } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { StatCard } from '../components/StatCard';

const COLORS = ['#075C27', '#168A36', '#4CAF50', '#81C784', '#F5A623', '#DC4545'];

export const ImpactAnalyticsPage: React.FC = () => {
  const { state, hasPermission } = useAdminAuth();
  const canExport = hasPermission('can_export_reports');

  const completed = state.donations.filter((d) => ['COMPLETED', 'DELIVERED'].includes(d.status));
  const cancelled = state.donations.filter((d) => d.status === 'CANCELLED');
  const expired = state.donations.filter((d) => d.status === 'EXPIRED');

  const measuredKg = completed.reduce((s, d) => s + Number(d.quantity_kg || 0), 0);
  const measuredMeals = completed.reduce((s, d) => s + Number(d.estimated_servings || 0), 0);
  // Documented transparent estimate factor: ~2.5 kg CO2e avoided per kg food redistributed (FAO/WRAP baseline)
  const estimatedCo2Kg = Math.round(measuredKg * 2.5 * 10) / 10;

  const monthlyData = useMemo(() => {
    const map: Record<string, { month: string; kg: number; meals: number }> = {};
    completed.forEach((d) => {
      const m = new Date(d.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
      });
      if (!map[m]) map[m] = { month: m, kg: 0, meals: 0 };
      map[m].kg += Number(d.quantity_kg || 0);
      map[m].meals += Number(d.estimated_servings || 0);
    });
    return Object.values(map);
  }, [completed]);

  const statusBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    state.donations.forEach((d) => {
      counts[d.status] = (counts[d.status] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [state.donations]);

  const exportCsv = () => {
    const headers = ['ID', 'Food Name', 'Category', 'Donor', 'NGO', 'Kg', 'Servings', 'Status', 'Created At'];
    const rows = state.donations.map((d) => [
      d.id,
      `"${d.food_name.replace(/"/g, '""')}"`,
      d.food_category,
      `"${(d.donor_name || '').replace(/"/g, '""')}"`,
      `"${(d.accepted_ngo_name || '').replace(/"/g, '""')}"`,
      d.quantity_kg,
      d.estimated_servings,
      d.status,
      d.created_at,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `foodbridge_impact_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#168A36]" />
            <span>Impact &amp; Sustainability Analytics</span>
          </h1>
          <p className="text-xs text-[#5E6B62]">
            Separates verified database measurements from documented environmental estimates.
          </p>
        </div>

        <div className="flex gap-2 no-print">
          {canExport && (
            <button
              onClick={exportCsv}
              className="cc-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          )}
          <button
            onClick={() => window.print()}
            className="cc-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print Report
          </button>
        </div>
      </div>

      {/* Measured vs Estimated */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard title="Measured Food Saved" value={`${measuredKg} kg`} subtitle="Verified deliveries" icon={BarChart3} />
        <StatCard title="Measured Meals Served" value={measuredMeals} subtitle="Verified deliveries" icon={BarChart3} />
        <StatCard title="Cancelled / Expired" value={`${cancelled.length} / ${expired.length}`} subtitle="Measured" icon={BarChart3} tone="amber" />
        <StatCard
          title="Est. CO₂e Avoided"
          value={`${estimatedCo2Kg} kg`}
          subtitle="Estimate (2.5 kg CO₂e/kg)"
          icon={BarChart3}
          tone="neutral"
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="cc-card p-5">
          <h2 className="text-sm font-bold text-[#17231B] mb-3">Monthly Kg Redistributed</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="kg" fill="#075C27" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cc-card p-5">
          <h2 className="text-sm font-bold text-[#17231B] mb-3">Monthly Meals Served</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="meals" stroke="#168A36" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cc-card p-5">
          <h2 className="text-sm font-bold text-[#17231B] mb-3">Status Distribution</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75}>
                  {statusBreakdown.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
