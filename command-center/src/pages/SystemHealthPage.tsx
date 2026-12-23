import React, { useEffect, useState } from 'react';
import { CheckCircle2, HeartPulse, RefreshCw, XCircle } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { runLiveHealthChecks } from '../services/commandCenterService';

export const SystemHealthPage: React.FC = () => {
  const { state } = useAdminAuth();
  const [checks, setChecks] = useState<Awaited<ReturnType<typeof runLiveHealthChecks>> | null>(null);
  const [checking, setChecking] = useState(false);

  const runChecks = async () => {
    setChecking(true);
    try {
      const res = await runLiveHealthChecks();
      setChecks(res);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void runChecks();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
            <HeartPulse className="w-6 h-6 text-[#168A36]" />
            <span>System Health Monitoring</span>
          </h1>
          <p className="text-xs text-[#5E6B62]">
            Live infrastructure probes against Supabase DB, Storage, and AI service. Zero fabricated
            uptime.
          </p>
        </div>
        <button
          onClick={runChecks}
          disabled={checking}
          className="cc-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
          <span>Run Live Check</span>
        </button>
      </div>

      {checks && (
        <div className="grid md:grid-cols-3 gap-4">
          <div className="cc-card p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#17231B]">Supabase PostgreSQL</span>
              {checks.supabaseDb.ok ? (
                <CheckCircle2 className="w-4 h-4 text-[#168A36]" />
              ) : (
                <XCircle className="w-4 h-4 text-[#DC4545]" />
              )}
            </div>
            <p className="text-xs text-[#5E6B62]">
              {checks.supabaseDb.ok
                ? `Connected (${checks.supabaseDb.latencyMs} ms)`
                : checks.supabaseDb.error}
            </p>
          </div>

          <div className="cc-card p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#17231B]">Supabase Storage</span>
              {checks.supabaseStorage.ok ? (
                <CheckCircle2 className="w-4 h-4 text-[#168A36]" />
              ) : (
                <XCircle className="w-4 h-4 text-[#DC4545]" />
              )}
            </div>
            <p className="text-xs text-[#5E6B62]">
              {checks.supabaseStorage.ok
                ? 'Buckets reachable'
                : checks.supabaseStorage.error || 'Unavailable'}
            </p>
          </div>

          <div className="cc-card p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#17231B]">AI Classification API</span>
              {checks.aiService.ok ? (
                <CheckCircle2 className="w-4 h-4 text-[#168A36]" />
              ) : (
                <XCircle className="w-4 h-4 text-[#DC4545]" />
              )}
            </div>
            <p className="text-xs text-[#5E6B62]">{checks.aiService.detail}</p>
          </div>
        </div>
      )}

      <div className="cc-card p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#17231B]">
          Recorded System Incidents ({state.systemIncidents.length})
        </h2>
        {state.systemIncidents.length === 0 ? (
          <p className="text-xs text-[#5E6B62]">No system incidents recorded.</p>
        ) : (
          <div className="space-y-2">
            {state.systemIncidents.map((inc) => (
              <div key={inc.id} className="p-3 rounded-xl bg-[#FDECEC] text-xs">
                <strong>{inc.service_name}</strong> ({inc.severity}): {inc.error_message}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
