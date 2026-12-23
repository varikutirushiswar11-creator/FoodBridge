import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { updateComplaintWithAudit } from '../services/commandCenterService';
import type { Complaint, ComplaintStatus, NotificationPriority } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';

const CATEGORIES = [
  'ALL',
  'Food quality',
  'Food safety',
  'Missing donation',
  'Failed pickup',
  'Delayed delivery',
  'Incorrect information',
  'Volunteer behaviour',
  'NGO-related issue',
  'Fraud or suspicious activity',
];

export const ComplaintsPage: React.FC = () => {
  const { state, hasPermission, refreshState } = useAdminAuth();
  const [catFilter, setCatFilter] = useState('ALL');
  const [selected, setSelected] = useState<Complaint | null>(null);
  const [status, setStatus] = useState<ComplaintStatus>('INVESTIGATING');
  const [priority, setPriority] = useState<NotificationPriority>('MEDIUM');
  const [notes, setNotes] = useState('');
  const [escalate, setEscalate] = useState(false);

  const canResolve = hasPermission('can_resolve_complaints');

  const filtered = state.complaints.filter(
    (c) => catFilter === 'ALL' || c.category === catFilter
  );

  const openModal = (c: Complaint) => {
    setSelected(c);
    setStatus(c.status);
    setPriority(c.priority || 'MEDIUM');
    setNotes(c.admin_notes || '');
    setEscalate(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    await updateComplaintWithAudit(selected, {
      status,
      priority,
      admin_notes: notes,
      escalation_level: escalate ? (selected.escalation_level || 0) + 1 : selected.escalation_level,
    });
    await refreshState();
    setSelected(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-[#F5A623]" />
            <span>Complaint &amp; Incident Management</span>
          </h1>
          <p className="text-xs text-[#5E6B62]">
            Triage, assign, escalate, and resolve safety and operational incidents.
          </p>
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-lg border border-[#E2EAE4] bg-white"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === 'ALL' ? 'All Categories' : c}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No complaints recorded"
          description="Submitted food safety and service complaints will appear here."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => (
            <div key={c.id} className="cc-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={c.status} />
                  <StatusBadge status={c.priority || 'MEDIUM'} />
                  <span className="text-xs font-bold text-[#17231B]">{c.reason}</span>
                  {c.escalation_level > 0 && (
                    <span className="text-[10px] font-bold text-[#DC4545]">
                      Escalation L{c.escalation_level}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#5E6B62] mt-1">
                  Reporter: {c.reporter_name} · Category: {c.category || 'General'}
                </p>
                <p className="text-xs text-[#17231B] mt-1">{c.description}</p>
              </div>
              {canResolve && (
                <button
                  onClick={() => openModal(c)}
                  className="cc-btn-secondary px-3.5 py-2 text-xs shrink-0"
                >
                  Investigate
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="cc-card p-6 max-w-md w-full space-y-4">
            <h2 className="text-base font-bold text-[#17231B]">Update Incident</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ComplaintStatus)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#E2EAE4] bg-white"
                >
                  {['OPEN', 'UNDER_REVIEW', 'INVESTIGATING', 'RESOLVED', 'REJECTED'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as NotificationPriority)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#E2EAE4] bg-white"
                >
                  {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={escalate}
                onChange={(e) => setEscalate(e.target.checked)}
              />
              <span>Escalate incident level (+1)</span>
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Investigation notes & resolution..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#E2EAE4]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="cc-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="cc-btn-primary px-4 py-2 text-xs">
                Save &amp; Audit Log
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
