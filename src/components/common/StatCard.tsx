import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'green' | 'amber' | 'neutral';
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'green',
}) => {
  const iconTone =
    tone === 'amber'
      ? 'bg-[#FFF5E5] text-[#F5A623]'
      : tone === 'neutral'
      ? 'bg-[#F2F5F3] text-[#17231B]'
      : 'bg-[#E6F5E9] text-[#168A36]';

  return (
    <div className="fb-card p-4 sm:p-5 flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-[#68746C] uppercase tracking-wider">{title}</p>
        <p className="text-2xl font-bold text-[#17231B] mt-1">{value}</p>
        {subtitle && <p className="text-xs text-[#68746C] mt-1">{subtitle}</p>}
      </div>
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
};
