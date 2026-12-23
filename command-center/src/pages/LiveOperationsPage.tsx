import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { interveneDonationWithAudit } from '../services/commandCenterService';
import type { Donation, DonationStatus } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';

type FilterTab =
  | 'ALL'
  | 'ACTIVE'
  | 'DELAYED_PICKUPS'
  | 'PENDING_ASSIGNMENT'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export const LiveOperationsPage: React.FC = () => {
  const { state, hasPermission, refreshState } = useAdminAuth();
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [interveneTarget, setInterveneTarget] = useState<Donation | null>(null);
  const [nextStatus, setNextStatus] = useState<DonationStatus>('CANCELLED');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const canIntervene = hasPermission('can_intervene_donations');

  const taskByDonation = useMemo(() => {
    const map = new Map<string, (typeof state.volunteerTasks)[number]>();
    state.volunteerTasks.forEach((t) => map.set(t.donation_id, t));
    return map;
  }, [state.volunteerTasks]);

  const filtered = useMemo(() => {
    const nowMs = Date.now();
    return state.donations.filter((d) => {
      if (filter === 'ACTIVE') {
        return ['AVAILABLE', 'REQUESTED', 'ACCEPTED', 'VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS', 'PICKED_UP'].includes(d.status);
      }
      if (filter === 'PENDING_ASSIGNMENT') {
        return d.status === 'ACCEPTED';
      }
      if (filter === 'DELAYED_PICKUPS') {
        const ageMins = (nowMs - new Date(d.created_at).getTime()) / 60000;
        return ['ACCEPTED', 'VOLUNTEER_ASSIGNED'].includes(d.status) && ageMins > 60;
      }
      if (filter === 'COMPLETED') {
        return ['COMPLETED', 'DELIVERED'].includes(d.status);
      }
      if (filter === 'CANCELLED') return d.status === 'CANCELLED';
      if (filter === 'EXPIRED') {
        return d.status === 'EXPIRED' || (d.status === 'AVAILABLE' && new Date(d.available_until).getTime() <= nowMs);
      }
      return true;
    });
  }, [state.donations, filter]);

  const handleIntervene = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interveneTarget) return;
    setError('');
    try {
      await interveneDonationWithAudit(interveneTarget, nextStatus, reason);
      await refreshState();
      setInterveneTarget(null);
      setReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Intervention failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
            <Activity className="w-6 h-6 text-[#168A36]" />
            <span>Live Operations Center</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#5E6B62]">
            Supabase Realtime lifecycle monitoring across all 10 donation states.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'ALL', label: 'All' },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'PENDING_ASSIGNMENT', label: 'Pending Assignment' },
            { id: 'DELAYED_PICKUPS', label: 'Delayed Pickups' },
            { id: 'COMPLETED', label: 'Completed' },
            { id: 'CANCELLED', label: 'Cancelled' },
            { id: 'EXPIRED', label: 'Expired' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              filter === tab.id
                ? 'bg-[#075C27] text-white border-[#075C27]'
                : 'bg-white text-[#5E6B62] border-[#E2EAE4]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No operations match this filter"
          description="Live donations from FoodBridge will appear here automatically as they are created."
        />
      ) : (
        <div className="cc-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6FAF7] border-b border-[#E2EAE4] text-[#5E6B62] uppercase">
              <tr>
                <th className="px-3.5 py-3">Donation</th>
                <th className="px-3.5 py-3">Donor</th>
                <th className="px-3.5 py-3">Recipient NGO</th>
                <th className="px-3.5 py-3">Volunteer</th>
                <th className="px-3.5 py-3">Qty</th>
                <th className="px-3.5 py-3">Deadline</th>
                <th className="px-3.5 py-3">Status</th>
                {canIntervene && <th className="px-3.5 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2EAE4]">
              {filtered.map((d) => {
                const task = taskByDonation.get(d.id);
                return (
                  <tr key={d.id} className="hover:bg-[#F6FAF7]">
                    <td className="px-3.5 py-3">
                      <p className="font-bold text-[#17231B]">{d.food_name}</p>
                      <p className="text-[10px] text-[#5E6B62] font-mono">{d.id.slice(0, 8)}</p>
                    </td>
                    <td className="px-3.5 py-3 text-[#17231B]">{d.donor_name}</td>
                    <td className="px-3.5 py-3 text-[#5E6B62]">{d.accepted_ngo_name || '—'}</td>
                    <td className="px-3.5 py-3 text-[#5E6B62]">{task?.volunteer_name || '—'}</td>
                    <td className="px-3.5 py-3">{d.quantity_kg} kg</td>
                    <td className="px-3.5 py-3 text-[#5E6B62]">
                      {new Date(d.available_until).toLocaleString()}
                    </td>
                    <td className="px-3.5 py-3">
                      <StatusBadge status={d.status} />
                    </td>
                    {canIntervene && (
                      <td className="px-3.5 py-3 text-right">
                        <button
                          onClick={() => setInterveneTarget(d)}
                          className="text-xs font-semibold text-[#075C27] hover:underline"
                        >
                          Intervene
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {interveneTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleIntervene} className="cc-card p-6 max-w-md w-full space-y-4">
            <div className="flex items-center gap-2 text-[#B87300]">
              <AlertTriangle className="w-5 h-5" />
              <h2 className="text-base font-bold text-[#17231B]">
                Audit-Logged Donation Intervention
              </h2>
            </div>
            {error && <p className="text-xs text-[#DC4545]">{error}</p>}
            <p className="text-xs text-[#5E6B62]">
              Target: <strong>{interveneTarget.food_name}</strong> ({interveneTarget.status})
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">Override Status</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as DonationStatus)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E2EAE4] bg-white"
              >
                <option value="CANCELLED">CANCELLED</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Mandatory Audit Reason</label>
              <textarea
                required
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Document why an administrative override is required..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E2EAE4]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInterveneTarget(null)}
                className="cc-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="cc-btn-primary px-4 py-2 text-xs">
                Apply &amp; Log
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
