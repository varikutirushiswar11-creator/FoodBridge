import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'green' | 'amber' | 'red' | 'neutral';
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'green',
}) => {
  const toneClass =
    tone === 'amber'
      ? 'bg-[#FFF5E5] text-[#B87300]'
      : tone === 'red'
      ? 'bg-[#FDECEC] text-[#DC4545]'
      : tone === 'neutral'
      ? 'bg-[#F1F5F2] text-[#17231B]'
      : 'bg-[#E6F5E9] text-[#075C27]';

  return (
    <div className="cc-card p-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-[#5E6B62] uppercase tracking-wider truncate">
          {title}
        </p>
        <p className="text-2xl font-bold text-[#17231B] mt-1">{value}</p>
        {subtitle && <p className="text-xs text-[#5E6B62] mt-0.5 truncate">{subtitle}</p>}
      </div>
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${toneClass}`}>
        <Icon className="w-4 h-4" />
      </div>
    </div>
  );
};
