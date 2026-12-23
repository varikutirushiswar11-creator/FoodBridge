import React from 'react';
import { Settings } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';

export const SettingsPage: React.FC = () => {
  const { state, isLiveSupabase } = useAdminAuth();

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
          <Settings className="w-6 h-6 text-[#168A36]" />
          <span>Platform &amp; Command Center Settings</span>
        </h1>
        <p className="text-xs text-[#5E6B62]">
          Shared configuration values read from the FoodBridge Supabase <code>platform_settings</code>{' '}
          table.
        </p>
      </div>

      <div className="cc-card p-5 space-y-3 text-xs">
        <p>
          <strong>Connection Mode:</strong>{' '}
          {isLiveSupabase ? 'Connected to Shared Supabase Project' : 'Not Configured'}
        </p>
        {state.platformSettings.length === 0 ? (
          <p className="text-[#5E6B62]">No platform settings loaded.</p>
        ) : (
          <div className="divide-y divide-[#E2EAE4]">
            {state.platformSettings.map((s) => (
              <div key={s.key} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <p className="font-bold text-[#17231B]">{s.key}</p>
                  {s.description && <p className="text-[#5E6B62]">{s.description}</p>}
                </div>
                <code className="px-2 py-1 rounded-md bg-[#F6FAF7] border border-[#E2EAE4]">
                  {JSON.stringify(s.value)}
                </code>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
