import React, { useMemo } from 'react';
import { AlertTriangle, Cpu, ShieldAlert } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';

export const AiIntelligencePage: React.FC = () => {
  const { state } = useAdminAuth();

  const aiDonations = state.donations.filter((d) => d.ai_classification);
  const rejectedOrUnclear = aiDonations.filter(
    (d) => d.ai_classification !== 'FOOD_DETECTED'
  );
  const correctedByHuman = aiDonations.filter(
    (d) =>
      d.ai_suggested_category &&
      d.food_category &&
      d.ai_suggested_category !== d.food_category
  );

  // Detect repeated cancellation patterns per donor (for human review only — never auto-suspends!)
  const suspiciousPatterns = useMemo(() => {
    const cancelCounts = new Map<string, { name: string; count: number }>();
    state.donations
      .filter((d) => d.status === 'CANCELLED')
      .forEach((d) => {
        const cur = cancelCounts.get(d.donor_id) || {
          name: d.donor_name || d.donor_id,
          count: 0,
        };
        cur.count += 1;
        cancelCounts.set(d.donor_id, cur);
      });
    return Array.from(cancelCounts.entries())
      .filter(([, v]) => v.count >= 3)
      .map(([id, v]) => ({ donorId: id, ...v }));
  }, [state.donations]);

  const rejectionRate = aiDonations.length
    ? `${Math.round((rejectedOrUnclear.length / aiDonations.length) * 100)}%`
    : 'N/A';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
          <Cpu className="w-6 h-6 text-[#168A36]" />
          <span>AI Intelligence &amp; Human Review Center</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#5E6B62]">
          Monitor real AI classification outputs. AI never auto-suspends accounts, certifies food
          safety, or accuses users of fraud.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard title="AI-Scanned Donations" value={aiDonations.length} icon={Cpu} />
        <StatCard
          title="Uncertain / Rejected"
          value={rejectedOrUnclear.length}
          subtitle={`Rate: ${rejectionRate}`}
          icon={AlertTriangle}
          tone="amber"
        />
        <StatCard
          title="Human Overrides"
          value={correctedByHuman.length}
          subtitle="Category adjusted by donor"
          icon={ShieldAlert}
        />
        <StatCard
          title="Pattern Flags"
          value={suspiciousPatterns.length}
          subtitle="Requires human review"
          icon={AlertTriangle}
          tone="red"
        />
      </div>

      {/* Human Review Queue */}
      <div className="cc-card p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#17231B]">
          Human Review Queue (Uncertain AI &amp; Repeated Cancellations)
        </h2>
        {rejectedOrUnclear.length === 0 && suspiciousPatterns.length === 0 ? (
          <p className="text-xs text-[#5E6B62]">
            No uncertain AI classifications or repeated cancellation flags currently in queue.
          </p>
        ) : (
          <div className="space-y-2">
            {rejectedOrUnclear.map((d) => (
              <div
                key={d.id}
                className="p-3 rounded-xl bg-[#FFF5E5] border border-[#F5D8A0] flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-bold text-[#17231B]">{d.food_name}</p>
                  <p className="text-[#5E6B62]">
                    AI Classification: {d.ai_classification} · Quality: {d.ai_image_quality || 'N/A'}
                  </p>
                </div>
                <StatusBadge status={d.status} />
              </div>
            ))}
            {suspiciousPatterns.map((p) => (
              <div
                key={p.donorId}
                className="p-3 rounded-xl bg-[#FDECEC] border border-[#F5C2C2] text-xs"
              >
                <strong>Repeated Cancellation Pattern (Human Review Required):</strong> {p.name}{' '}
                has {p.count} cancelled donations.
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
