import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon: Icon, title, description }) => (
  <div className="cc-card p-8 text-center flex flex-col items-center justify-center">
    <div className="w-11 h-11 rounded-2xl bg-[#E6F5E9] text-[#075C27] flex items-center justify-center mb-3">
      <Icon className="w-5 h-5" />
    </div>
    <h3 className="text-sm font-bold text-[#17231B]">{title}</h3>
    <p className="text-xs text-[#5E6B62] mt-1 max-w-md">{description}</p>
  </div>
);
