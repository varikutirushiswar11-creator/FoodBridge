import React from 'react';
import { KeyRound, PackageCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { DonationCard } from '../../components/donations/DonationCard';
import { EmptyState } from '../../components/common/EmptyState';

export const NgoAcceptedDonationsPage: React.FC = () => {
  const { user, db } = useAuth();

  const myAccepted = db.donations.filter((d) => d.accepted_ngo_id === user?.id);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B]">Accepted & Received Donations</h1>
        <p className="text-sm text-[#68746C]">
          Track incoming volunteer pickups and view delivery OTPs to confirm receipt.
        </p>
      </div>

      {myAccepted.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="No accepted donations yet"
          description="Browse available donations nearby and accept surplus food for your community."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {myAccepted.map((don) => {
            const activeOtp = db.deliveryOtps.find(
              (o) => o.donation_id === don.id && !o.is_used
            );
            return (
              <DonationCard
                key={don.id}
                donation={don}
                actionSlot={
                  activeOtp ? (
                    <div className="p-2.5 rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#075C27] flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5" /> Delivery OTP:
                      </span>
                      <span className="text-base font-extrabold tracking-widest text-[#075C27]">
                        {activeOtp.code}
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-[#68746C]">
                      {don.status === 'COMPLETED'
                        ? 'Delivered & OTP verified'
                        : 'Awaiting volunteer pickup'}
                    </p>
                  )
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
