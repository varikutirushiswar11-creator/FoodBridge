import React from 'react';
import { FileSearch } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { EmptyState } from '../components/EmptyState';

export const AuditLogsPage: React.FC = () => {
  const { state } = useAdminAuth();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
          <FileSearch className="w-6 h-6 text-[#168A36]" />
          <span>Tamper-Resistant Audit Logs</span>
        </h1>
        <p className="text-xs text-[#5E6B62]">
          Append-only database audit trail. Ordinary administrators cannot edit or delete logs.
        </p>
      </div>

      {state.auditLogs.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No audit events recorded yet"
          description="NGO approvals, suspensions, donation interventions, and permission changes will be logged here."
        />
      ) : (
        <div className="cc-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6FAF7] border-b border-[#E2EAE4] text-[#5E6B62] uppercase">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2EAE4]">
              {state.auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#F6FAF7]">
                  <td className="px-4 py-3 text-[#5E6B62]">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#17231B]">{log.admin_email}</td>
                  <td className="px-4 py-3 font-bold text-[#075C27]">{log.action}</td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    {log.target_table}:{log.target_id.slice(0, 8)}
                  </td>
                  <td className="px-4 py-3 text-[#5E6B62]">{log.reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
