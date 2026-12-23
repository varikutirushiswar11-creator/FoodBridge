import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, CheckCircle2, MapPin, Navigation, Truck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';

export const VolunteerDashboardPage: React.FC = () => {
  const { user, db } = useAuth();
  const navigate = useNavigate();

  const volProfile = db.volunteerProfiles.find((v) => v.user_id === user?.id);
  const myTasks = db.volunteerTasks.filter((t) => t.volunteer_id === user?.id);
  const activeTasks = myTasks.filter((t) => !['DELIVERED', 'CANCELLED'].includes(t.status));
  const completedTasks = myTasks.filter((t) => t.status === 'DELIVERED');
  const availableDonations = db.donations.filter((d) => d.status === 'ACCEPTED');

  return (
    <div className="space-y-6">
      <div className="fb-card p-5 sm:p-6 bg-gradient-to-r from-[#075C27] to-[#168A36] text-white border-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#E6F5E9]">
            Volunteer Portal
          </p>
          <h1 className="text-xl sm:text-2xl font-bold mt-1">
            Ready to deliver, {user?.full_name}?
          </h1>
          <p className="text-xs sm:text-sm text-[#E6F5E9] mt-1">
            {availableDonations.length} pickup tasks waiting near your area.
          </p>
        </div>
        <button
          onClick={() => navigate('/volunteer/tasks')}
          className="bg-white text-[#075C27] hover:bg-[#E6F5E9] font-bold text-sm px-4 py-2.5 rounded-xl inline-flex items-center gap-2 shrink-0"
        >
          <Navigation className="w-4 h-4" />
          <span>View Tasks ({availableDonations.length})</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard title="Active Tasks" value={activeTasks.length} icon={Truck} tone="amber" />
        <StatCard
          title="Completed Deliveries"
          value={volProfile?.total_pickups ?? completedTasks.length}
          icon={CheckCircle2}
        />
        <StatCard
          title="Distance Travelled"
          value={`${volProfile?.total_distance_km ?? 0} km`}
          icon={MapPin}
        />
        <StatCard
          title="Reward Points"
          value={volProfile?.reward_points ?? 0}
          icon={Award}
        />
      </div>

      <div>
        <h2 className="text-lg font-bold text-[#17231B] mb-3">Your Active Delivery</h2>
        {activeTasks.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No pickup tasks assigned yet."
            description="Check available tasks to pick up surplus food from donors and deliver to verified NGOs."
            action={
              <button
                onClick={() => navigate('/volunteer/tasks')}
                className="fb-btn-primary px-4 py-2 text-xs"
              >
                Find Pickup Tasks
              </button>
            }
          />
        ) : (
          <div className="space-y-3">
            {activeTasks.map((task) => {
              const don = db.donations.find((d) => d.id === task.donation_id);
              if (!don) return null;
              return (
                <div
                  key={task.id}
                  onClick={() => navigate('/volunteer/tasks')}
                  className="fb-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={task.status} />
                      <span className="text-xs text-[#68746C]">
                        {task.estimated_distance_km} km · ~{task.estimated_duration_min} min
                      </span>
                    </div>
                    <h3 className="font-bold text-[#17231B] mt-2">{don.food_name}</h3>
                    <p className="text-xs text-[#68746C] mt-0.5">
                      {don.donor_name} → {don.accepted_ngo_name}
                    </p>
                  </div>
                  <button className="fb-btn-primary px-4 py-2 text-xs shrink-0">
                    Continue Delivery →
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
