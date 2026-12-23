import React from 'react';
import { Bell, CheckCircle2 } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { resolveAdminNotification } from '../services/commandCenterService';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';

export const NotificationsPage: React.FC = () => {
  const { user, state, refreshState } = useAdminAuth();

  const handleResolve = async (id: string) => {
    if (!user) return;
    await resolveAdminNotification(id, user.id);
    await refreshState();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
          <Bell className="w-6 h-6 text-[#168A36]" />
          <span>Central Notification Center</span>
        </h1>
        <p className="text-xs text-[#5E6B62]">
          Real-time alerts for NGO applications, safety reports, delayed deliveries, and system
          incidents.
        </p>
      </div>

      {state.adminNotifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No administrative alerts"
          description="Operational and safety alerts will appear here in real time."
        />
      ) : (
        <div className="space-y-2.5">
          {state.adminNotifications.map((n) => (
            <div
              key={n.id}
              className={`cc-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                !n.is_resolved ? 'border-l-4 border-l-[#075C27]' : 'opacity-70'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={n.priority} />
                  <span className="text-xs font-bold text-[#17231B]">{n.title}</span>
                  <span className="text-[11px] text-[#5E6B62]">({n.category})</span>
                </div>
                <p className="text-xs text-[#5E6B62] mt-1">{n.message}</p>
              </div>
              {n.is_resolved ? (
                <span className="text-xs font-semibold text-[#168A36] inline-flex items-center gap-1 shrink-0">
                  <CheckCircle2 className="w-4 h-4" /> Resolved
                </span>
              ) : (
                <button
                  onClick={() => handleResolve(n.id)}
                  className="cc-btn-secondary px-3 py-1.5 text-xs shrink-0"
                >
                  Mark Resolved
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
