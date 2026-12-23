import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Search,
  Utensils,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DonationCard } from '../../components/donations/DonationCard';
import { EmptyState } from '../../components/common/EmptyState';
import { calculateDistanceKm } from '../../utils/geo';
import { isExpired } from '../../utils/format';

export const NgoDashboardPage: React.FC = () => {
  const { user, db } = useAuth();
  const navigate = useNavigate();

  const ngoProfile = db.ngoProfiles.find((n) => n.user_id === user?.id);
  const available = db.donations.filter(
    (d) => d.status === 'AVAILABLE' && !isExpired(d.available_until)
  );
  const myAccepted = db.donations.filter((d) => d.accepted_ngo_id === user?.id);
  const received = myAccepted.filter((d) => ['COMPLETED', 'DELIVERED'].includes(d.status));
  const activeAccepted = myAccepted.filter(
    (d) => !['COMPLETED', 'DELIVERED', 'CANCELLED', 'EXPIRED'].includes(d.status)
  );
  const totalMealsReceived = received.reduce((sum, d) => sum + d.estimated_servings, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="fb-card p-5 sm:p-6 bg-gradient-to-r from-[#075C27] to-[#168A36] text-white border-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E6F5E9]">
              NGO Dashboard
            </p>
            {ngoProfile && <StatusBadge status={ngoProfile.verification_status} />}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold mt-1">
            {ngoProfile?.organisation_name || user?.full_name}
          </h1>
          <p className="text-xs sm:text-sm text-[#E6F5E9] mt-1">
            Discover nearby surplus food and coordinate safe deliveries.
          </p>
        </div>
        <button
          onClick={() => navigate('/ngo/browse')}
          className="bg-white text-[#075C27] hover:bg-[#E6F5E9] font-bold text-sm px-4 py-2.5 rounded-xl inline-flex items-center gap-2 shrink-0"
        >
          <Search className="w-4 h-4" />
          <span>Browse Donations</span>
        </button>
      </div>

      {/* Verification Alert if not verified */}
      {ngoProfile && ngoProfile.verification_status !== 'VERIFIED' && (
        <div className="fb-card p-4 border-l-4 border-l-[#F5A623] bg-[#FFF5E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#B87300] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#17231B]">
                Verification Status: {ngoProfile.verification_status}
              </p>
              <p className="text-xs text-[#68746C] mt-0.5">
                {ngoProfile.verification_status === 'REJECTED'
                  ? ngoProfile.rejection_reason
                  : 'Only verified NGOs can accept food donations. Upload your documents for Admin review.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/ngo/verification')}
            className="fb-btn-primary px-4 py-2 text-xs shrink-0"
          >
            Manage Documents
          </button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard title="Available Nearby" value={available.length} icon={Building2} />
        <StatCard title="Active Requests" value={activeAccepted.length} icon={Clock} tone="amber" />
        <StatCard title="Donations Received" value={received.length} icon={CheckCircle2} />
        <StatCard title="Meals Received" value={totalMealsReceived} icon={Utensils} />
      </div>

      {/* Nearby Available Preview */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-[#17231B]">Nearby Available Food</h2>
          <button
            onClick={() => navigate('/ngo/browse')}
            className="text-xs font-semibold text-[#168A36] hover:underline"
          >
            Explore all ({available.length}) →
          </button>
        </div>
        {available.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No food donations are currently available nearby."
            description="Check back soon or refresh to see newly posted surplus food from local donors."
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {available.slice(0, 3).map((don) => (
              <DonationCard
                key={don.id}
                donation={don}
                distanceKm={
                  ngoProfile
                    ? calculateDistanceKm(
                        ngoProfile.latitude,
                        ngoProfile.longitude,
                        don.pickup_latitude,
                        don.pickup_longitude
                      )
                    : undefined
                }
                onSelect={() => navigate('/ngo/browse')}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
