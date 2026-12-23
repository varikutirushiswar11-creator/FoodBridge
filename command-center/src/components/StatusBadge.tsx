import React from 'react';

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = status.toUpperCase();
  let cls = 'bg-[#F1F5F2] text-[#17231B]';
  if (['AVAILABLE', 'VERIFIED', 'COMPLETED', 'DELIVERED', 'RESOLVED', 'LOW'].includes(s)) {
    cls = 'bg-[#E6F5E9] text-[#075C27]';
  } else if (
    [
      'ACCEPTED',
      'VOLUNTEER_ASSIGNED',
      'PICKUP_IN_PROGRESS',
      'PICKED_UP',
      'PENDING',
      'UNDER_REVIEW',
      'INVESTIGATING',
      'MEDIUM',
      'HIGH',
    ].includes(s)
  ) {
    cls = 'bg-[#FFF5E5] text-[#B87300]';
  } else if (['CANCELLED', 'EXPIRED', 'REJECTED', 'CRITICAL', 'OPEN'].includes(s)) {
    cls = 'bg-[#FDECEC] text-[#DC4545]';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};
