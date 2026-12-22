import React from 'react';
import type { DonationStatus, VerificationStatus } from '../../types';
import { getStatusBadgeStyle } from '../../utils/format';

interface StatusBadgeProps {
  status: DonationStatus | VerificationStatus | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'sm' }) => {
  const { bg, text, label } = getStatusBadgeStyle(status as DonationStatus);
  const pad = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full tracking-wide ${bg} ${text} ${pad}`}
    >
      {label}
    </span>
  );
};
