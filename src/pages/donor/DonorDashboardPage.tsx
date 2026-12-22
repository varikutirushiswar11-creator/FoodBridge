import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Package,
  Plus,
  Utensils,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { StatCard } from '../../components/common/StatCard';
import { DonationCard } from '../../components/donations/DonationCard';
import { EmptyState } from '../../components/common/EmptyState';

export const DonorDashboardPage: React.FC = () => {
  const { user, db } = useAuth();
  const navigate = useNavigate();

  const donorProfile = db.donorProfiles.find((d) => d.user_id === user?.id);
  const myDonations = db.donations.filter((d) => d.donor_id === user?.id);

  const activeDonations = myDonations.filter((d) =>
    ['AVAILABLE', 'REQUESTED', 'ACCEPTED', 'VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS', 'PICKED_UP'].includes(
      d.status
    )
  );
  const completedDonations = myDonations.filter((d) =>
    ['COMPLETED', 'DELIVERED'].includes(d.status)
  );
  const totalMealsShared = myDonations
    .filter((d) => d.status !== 'CANCELLED' && d.status !== 'EXPIRED')
    .reduce((sum, d) => sum + d.estimated_servings, 0);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="fb-card p-5 sm:p-6 bg-gradient-to-r from-[#075C27] to-[#168A36] text-white border-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#E6F5E9]">
            Donor Dashboard
          </p>
          <h1 className="text-xl sm:text-2xl font-bold mt-1">
            Welcome, {donorProfile?.business_name || user?.full_name}
          </h1>
          <p className="text-xs sm:text-sm text-[#E6F5E9] mt-1">
            Share surplus food safely with verified NGOs nearby.
          </p>
        </div>
        <button
          onClick={() => navigate('/donor/create')}
          className="bg-white text-[#075C27] hover:bg-[#E6F5E9] font-bold text-sm px-4 py-2.5 rounded-xl inline-flex items-center gap-2 shrink-0 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Create Donation</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard title="Total Donations" value={myDonations.length} icon={Package} />
        <StatCard title="Meals Shared" value={totalMealsShared} icon={Utensils} />
        <StatCard
          title="Active Donations"
          value={activeDonations.length}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Completed"
          value={completedDonations.length}
          icon={CheckCircle2}
        />
      </div>

      {/* Active Donations */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-[#17231B]">Active Donations</h2>
          <button
            onClick={() => navigate('/donor/donations')}
            className="text-xs font-semibold text-[#168A36] hover:underline"
          >
            View all history →
          </button>
        </div>

        {activeDonations.length === 0 ? (
          <EmptyState
            icon={Utensils}
            title="No active donations"
            description="Post surplus food with our AI food recognition form to connect with nearby NGOs."
            action={
              <button
                onClick={() => navigate('/donor/create')}
                className="fb-btn-primary px-4 py-2 text-xs"
              >
                Post Surplus Food
              </button>
            }
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeDonations.map((don) => (
              <DonationCard
                key={don.id}
                donation={don}
                onSelect={() => navigate('/donor/donations')}
                actionSlot={
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#68746C]">
                      {don.accepted_ngo_name
                        ? `NGO: ${don.accepted_ngo_name}`
                        : 'Awaiting NGO acceptance'}
                    </span>
                    <span className="font-semibold text-[#168A36]">Track →</span>
                  </div>
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* Recently Completed */}
      {completedDonations.length > 0 && (
        <div>
          <h2 className="text-lg font-bold text-[#17231B] mb-3">Recently Completed</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {completedDonations.slice(0, 3).map((don) => (
              <DonationCard key={don.id} donation={don} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
