import type { DonationStatus, VerificationStatus } from '../types';

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const absMins = Math.round(Math.abs(diffMs) / 60000);

  if (absMins < 1) return 'Just now';
  if (absMins < 60) {
    return diffMs > 0 ? `in ${absMins}m` : `${absMins}m ago`;
  }
  const absHours = Math.round(absMins / 60);
  if (absHours < 24) {
    return diffMs > 0 ? `in ${absHours}h` : `${absHours}h ago`;
  }
  const absDays = Math.round(absHours / 24);
  return diffMs > 0 ? `in ${absDays}d` : `${absDays}d ago`;
}

export function formatDateTime(isoString: string): string {
  return new Date(isoString).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isExpiringSoon(availableUntil: string): boolean {
  const diffMs = new Date(availableUntil).getTime() - Date.now();
  return diffMs > 0 && diffMs <= 90 * 60 * 1000;
}

export function isExpired(availableUntil: string): boolean {
  return new Date(availableUntil).getTime() <= Date.now();
}

export function getStatusBadgeStyle(status: DonationStatus | VerificationStatus): {
  bg: string;
  text: string;
  label: string;
} {
  switch (status) {
    case 'AVAILABLE':
    case 'VERIFIED':
    case 'COMPLETED':
    case 'DELIVERED':
      return { bg: 'bg-[#E6F5E9]', text: 'text-[#075C27]', label: status.replace(/_/g, ' ') };
    case 'ACCEPTED':
    case 'VOLUNTEER_ASSIGNED':
    case 'PICKUP_IN_PROGRESS':
    case 'PICKED_UP':
    case 'REQUESTED':
    case 'PENDING':
      return { bg: 'bg-[#FFF5E5]', text: 'text-[#B87300]', label: status.replace(/_/g, ' ') };
    case 'CANCELLED':
    case 'EXPIRED':
    case 'REJECTED':
      return { bg: 'bg-[#FDECEC]', text: 'text-[#DC4545]', label: status.replace(/_/g, ' ') };
    default:
      return { bg: 'bg-gray-100', text: 'text-gray-700', label: String(status) };
  }
}
