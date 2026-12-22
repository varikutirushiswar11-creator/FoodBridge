import React from 'react';
import { Bell, CheckCheck, Info, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/foodbridgeService';
import { formatRelativeTime } from '../../utils/format';
import { EmptyState } from '../../components/common/EmptyState';

export const NotificationsPage: React.FC = () => {
  const { user, db } = useAuth();
  const userNotifs = db.notifications.filter((n) => n.user_id === user?.id);
  const unreadCount = userNotifs.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B]">Notifications</h1>
          <p className="text-sm text-[#68746C]">
            Real-time updates on donations, pickups, OTPs, and verification.
          </p>
        </div>
        {unreadCount > 0 && user && (
          <button
            onClick={() => markAllNotificationsRead(user.id)}
            className="fb-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all read ({unreadCount})
          </button>
        )}
      </div>

      {userNotifs.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="You'll see real-time alerts here when donations are posted, accepted, or delivered."
        />
      ) : (
        <div className="space-y-2.5">
          {userNotifs.map((n) => {
            const Icon =
              n.type === 'SUCCESS'
                ? CheckCircle2
                : n.type === 'WARNING' || n.type === 'ERROR'
                ? AlertTriangle
                : Info;
            const tone =
              n.type === 'SUCCESS'
                ? 'bg-[#E6F5E9] text-[#168A36]'
                : n.type === 'WARNING'
                ? 'bg-[#FFF5E5] text-[#F5A623]'
                : 'bg-[#F2F5F3] text-[#17231B]';

            return (
              <div
                key={n.id}
                onClick={() => !n.is_read && markNotificationRead(n.id)}
                className={`fb-card p-4 flex items-start gap-3.5 cursor-pointer transition-colors ${
                  !n.is_read ? 'border-l-4 border-l-[#168A36] bg-[#F7FAF8]' : ''
                }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#17231B]">{n.title}</h3>
                    <span className="text-xs text-[#68746C] shrink-0">
                      {formatRelativeTime(n.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-[#68746C] mt-1">{n.message}</p>
                </div>
                {!n.is_read && (
                  <span className="w-2 h-2 rounded-full bg-[#168A36] mt-2 shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
