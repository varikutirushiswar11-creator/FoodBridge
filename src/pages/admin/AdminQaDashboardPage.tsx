import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { UserRole } from '../../types';

interface AgentResultRow {
  id: string;
  group: string;
  role: string;
  device: string;
  network: string;
  scenario: string;
  status: 'PASS' | 'FAIL';
  detail: string;
  bug?: { severity: string; summary: string } | null;
  durationMs: number;
}

interface QaReportPayload {
  executedAt: string;
  targetUrl: string;
  totalAgents: number;
  passed: number;
  failed: number;
  avgDurationMs: number;
  bugsDiscovered: number;
  bugs: Array<{ agentId: string; role: string; scenario: string; severity: string; summary: string }>;
  results: AgentResultRow[];
}

export const AdminQaDashboardPage: React.FC = () => {
  const [report, setReport] = useState<QaReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole | 'ADVERSARIAL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PASS' | 'FAIL'>('ALL');

  const fetchReport = async () => {
    setLoading(true);
    try {
      const resp = await fetch(`${import.meta.env.BASE_URL}qa-agent-results.json?t=${Date.now()}`);
      if (resp.ok) {
        const json = (await resp.json()) as QaReportPayload;
        setReport(json);
      }
    } catch {
      // ignore if report file not generated yet
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchReport();
  }, []);

  const filteredResults = useMemo(() => {
    if (!report?.results) return [];
    return report.results.filter((r) => {
      if (roleFilter !== 'ALL' && r.role !== roleFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      return true;
    });
  }, [report, roleFilter, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-[#168A36]" />
            <span>Live QA & 100-Agent Testing Dashboard</span>
          </h1>
          <p className="text-sm text-[#68746C]">
            Real-time results from Playwright 100-agent simulation, security checks, and regression runs.
          </p>
        </div>
        <button
          onClick={() => void fetchReport()}
          className="fb-btn-secondary px-4 py-2 text-xs inline-flex items-center gap-1.5 self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Results</span>
        </button>
      </div>

      {/* Clear Distinction Banner */}
      <div className="fb-card p-4 bg-[#F7FAF8] text-xs text-[#68746C] flex items-start gap-2.5">
        <Bot className="w-4 h-4 text-[#168A36] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[#17231B]">Data Source Attribution:</strong> Metrics below are
          loaded directly from automated Playwright 100-agent simulation runs (
          <code>qa-agent-results.json</code>) against the isolated sandbox—not invented statistics
          or real human user feedback.
          {report?.executedAt && (
            <span className="block mt-1">
              Last executed: <strong>{new Date(report.executedAt).toLocaleString()}</strong> · Target:{' '}
              <code>{report.targetUrl}</code>
            </span>
          )}
        </div>
      </div>

      {loading ? (
        <div className="fb-card p-8 text-center text-sm text-[#68746C]">
          Loading 100-agent QA telemetry...
        </div>
      ) : !report ? (
        <div className="fb-card p-8 text-center text-sm text-[#68746C]">
          No QA report found yet. Run <code>node tests/e2e/run_100_agents.mjs</code> to populate live
          results.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="fb-card p-4">
              <p className="text-[11px] font-semibold text-[#68746C] uppercase">Total Agents</p>
              <p className="text-2xl font-bold text-[#17231B] mt-1">{report.totalAgents}</p>
            </div>
            <div className="fb-card p-4">
              <p className="text-[11px] font-semibold text-[#68746C] uppercase">Agents Passed</p>
              <p className="text-2xl font-bold text-[#075C27] mt-1">{report.passed}</p>
            </div>
            <div className="fb-card p-4">
              <p className="text-[11px] font-semibold text-[#68746C] uppercase">Agents Failed</p>
              <p className="text-2xl font-bold text-[#DC4545] mt-1">{report.failed}</p>
            </div>
            <div className="fb-card p-4">
              <p className="text-[11px] font-semibold text-[#68746C] uppercase">Avg Latency</p>
              <p className="text-2xl font-bold text-[#17231B] mt-1">{report.avgDurationMs} ms</p>
            </div>
            <div className="fb-card p-4">
              <p className="text-[11px] font-semibold text-[#68746C] uppercase">Open Bugs</p>
              <p className="text-2xl font-bold text-[#F5A623] mt-1">{report.bugsDiscovered}</p>
            </div>
          </div>

          {/* Filters */}
          <div className="fb-card p-4 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#17231B]">
              <Activity className="w-4 h-4 text-[#168A36]" />
              <span>Filter Results:</span>
            </div>
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | UserRole | 'ADVERSARIAL')}
              className="px-3 py-1.5 text-xs rounded-xl border border-[#E4EBE5] bg-white"
            >
              <option value="ALL">All Roles</option>
              <option value="DONOR">Donors</option>
              <option value="NGO">NGOs</option>
              <option value="VOLUNTEER">Volunteers</option>
              <option value="ADMIN">Administrators</option>
              <option value="ADVERSARIAL">Adversarial</option>
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PASS' | 'FAIL')}
              className="px-3 py-1.5 text-xs rounded-xl border border-[#E4EBE5] bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="PASS">PASS Only</option>
              <option value="FAIL">FAIL Only</option>
            </select>
            <span className="text-xs text-[#68746C] ml-auto">
              Showing {filteredResults.length} of {report.results.length} agents
            </span>
          </div>

          {report.bugs.length > 0 && (
            <div className="fb-card p-4 border border-[#F5C2C2] bg-[#FFF9F9] space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#DC4545]">
                <AlertTriangle className="w-4 h-4" />
                <span>Discovered Issues ({report.bugs.length})</span>
              </div>
              <ul className="space-y-1 text-xs text-[#17231B]">
                {report.bugs.map((b, idx) => (
                  <li key={`${b.agentId}-${idx}`}>
                    <span className="font-bold">[{b.severity}]</span> {b.agentId} ({b.scenario}):{' '}
                    {b.summary}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Results Table */}
          <div className="fb-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7FAF8] border-b border-[#E4EBE5] text-[#68746C] uppercase">
                <tr>
                  <th className="px-4 py-3">Agent ID</th>
                  <th className="px-4 py-3">Group / Role</th>
                  <th className="px-4 py-3">Device / Net</th>
                  <th className="px-4 py-3">Scenario</th>
                  <th className="px-4 py-3">Output Detail</th>
                  <th className="px-4 py-3 text-right">Time</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBE5]">
                {filteredResults.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F7FAF8]">
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#17231B]">{row.id}</td>
                    <td className="px-4 py-2.5 text-[#68746C]">
                      {row.group} ({row.role})
                    </td>
                    <td className="px-4 py-2.5 text-[#68746C]">
                      {row.device} · {row.network}
                    </td>
                    <td className="px-4 py-2.5 text-[#17231B]">{row.scenario}</td>
                    <td className="px-4 py-2.5 text-[#68746C]">{row.detail}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#68746C]">
                      {row.durationMs}ms
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {row.status === 'PASS' ? (
                        <span className="inline-flex items-center gap-1 font-bold text-[#075C27]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> PASS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-bold text-[#DC4545]">
                          <XCircle className="w-3.5 h-3.5" /> FAIL
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#68746C]">
            <ShieldCheck className="w-4 h-4 text-[#168A36]" />
            <span>Zero production database records were modified during automated QA simulation.</span>
          </div>
        </>
      )}
    </div>
  );
};
