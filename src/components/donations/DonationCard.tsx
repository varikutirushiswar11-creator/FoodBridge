import React from 'react';
import { Clock, MapPin, Package, Thermometer, Users, AlertTriangle } from 'lucide-react';
import type { Donation } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { formatRelativeTime, isExpired, isExpiringSoon } from '../../utils/format';

interface DonationCardProps {
  donation: Donation;
  distanceKm?: number;
  onSelect?: (donation: Donation) => void;
  actionSlot?: React.ReactNode;
}

export const DonationCard: React.FC<DonationCardProps> = ({
  donation,
  distanceKm,
  onSelect,
  actionSlot,
}) => {
  const expiringSoon = isExpiringSoon(donation.available_until);
  const expired = isExpired(donation.available_until);

  return (
    <div
      className={`fb-card overflow-hidden flex flex-col transition-shadow hover:shadow-md ${
        onSelect ? 'cursor-pointer' : ''
      }`}
      onClick={() => onSelect?.(donation)}
    >
      <div className="relative h-44 w-full bg-[#E6F5E9] overflow-hidden">
        <img
          src={donation.image_url}
          alt={donation.food_name}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <StatusBadge status={expired && donation.status === 'AVAILABLE' ? 'EXPIRED' : donation.status} />
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/95 text-[#17231B] shadow-xs">
            {donation.food_category}
          </span>
        </div>
        {distanceKm !== undefined && (
          <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#17231B]/80 text-white backdrop-blur-xs">
            {distanceKm} km away
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold text-[#17231B] text-base leading-snug line-clamp-1">
              {donation.food_name}
            </h3>
          </div>
          <p className="text-xs font-medium text-[#168A36] mt-0.5">{donation.donor_name}</p>

          <div className="grid grid-cols-2 gap-2 mt-3 text-xs text-[#68746C]">
            <div className="flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[#168A36] shrink-0" />
              <span>{donation.quantity_kg} kg</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#168A36] shrink-0" />
              <span>~{donation.estimated_servings} servings</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Thermometer className="w-3.5 h-3.5 text-[#168A36] shrink-0" />
              <span className="truncate">{donation.storage_condition}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#168A36] shrink-0" />
              <span className={expiringSoon ? 'text-[#F5A623] font-semibold' : ''}>
                Until {formatRelativeTime(donation.available_until)}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-1.5 mt-2.5 text-xs text-[#68746C]">
            <MapPin className="w-3.5 h-3.5 text-[#68746C] shrink-0 mt-0.5" />
            <span className="line-clamp-1">{donation.pickup_address}</span>
          </div>

          {expiringSoon && donation.status === 'AVAILABLE' && (
            <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[#B87300] bg-[#FFF5E5] px-2.5 py-1.5 rounded-lg">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Expiring soon — prioritize pickup</span>
            </div>
          )}
        </div>

        {actionSlot && (
          <div className="pt-2 border-t border-[#E4EBE5]" onClick={(e) => e.stopPropagation()}>
            {actionSlot}
          </div>
        )}
      </div>
    </div>
  );
};
