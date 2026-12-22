import React from 'react';
import { Award, CheckCircle2, MapPin } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDateTime } from '../../utils/format';

export const VolunteerHistoryPage: React.FC = () => {
  const { user, db } = useAuth();
  const volProfile = db.volunteerProfiles.find((v) => v.user_id === user?.id);
  const myTasks = db.volunteerTasks.filter((t) => t.volunteer_id === user?.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B]">Task History & Rewards</h1>
          <p className="text-sm text-[#68746C]">
            Review your completed deliveries, distance travelled, and reward points.
          </p>
        </div>
        <div className="fb-card px-4 py-2.5 flex items-center gap-2 bg-[#E6F5E9] border-[#CBE7D1]">
          <Award className="w-5 h-5 text-[#075C27]" />
          <span className="text-sm font-bold text-[#075C27]">
            {volProfile?.reward_points ?? 0} Reward Points
          </span>
        </div>
      </div>

      {myTasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No task history yet"
          description="Completed and cancelled delivery tasks will appear here."
        />
      ) : (
        <div className="space-y-3">
          {myTasks.map((task) => {
            const don = db.donations.find((d) => d.id === task.donation_id);
            return (
              <div
                key={task.id}
                className="fb-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={task.status} />
                    <span className="text-xs text-[#68746C]">
                      {formatDateTime(task.delivered_at || task.assigned_at)}
                    </span>
                  </div>
                  <h3 className="font-bold text-[#17231B] mt-1.5">
                    {don?.food_name || 'Food Delivery'}
                  </h3>
                  <p className="text-xs text-[#68746C]">
                    {don?.donor_name} → {don?.accepted_ngo_name}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="flex items-center gap-1 text-[#68746C]">
                    <MapPin className="w-3.5 h-3.5 text-[#168A36]" />
                    {task.estimated_distance_km} km
                  </span>
                  <span className="font-bold text-[#075C27]">
                    +{task.reward_points_earned} pts
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
