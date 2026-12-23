import React, { useState } from 'react';
import { Building2, Search, ShieldOff, ShieldCheck, Truck, Utensils } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { toggleUserSuspensionWithAudit } from '../services/commandCenterService';
import type { Profile } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';

const PAGE_SIZE = 10;

export const DonorsPage: React.FC = () => {
  const { state, hasPermission, refreshState } = useAdminAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const canSuspend = hasPermission('can_suspend_users');

  const donors = state.donorProfiles.filter((d) =>
    !search.trim() ||
    d.business_name.toLowerCase().includes(search.toLowerCase()) ||
    d.address.toLowerCase().includes(search.toLowerCase())
  );
  const paged = donors.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleSuspend = async (prof: Profile) => {
    const reason = window.prompt(`Reason to ${prof.is_suspended ? 'reactivate' : 'suspend'} ${prof.full_name}:`);
    if (!reason) return;
    await toggleUserSuspensionWithAudit(prof, reason);
    await refreshState();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
          <Utensils className="w-6 h-6 text-[#168A36]" />
          <span>Donor Management</span>
        </h1>
        <p className="text-xs text-[#5E6B62]">Search donor businesses, review donation counts, and manage status.</p>
      </div>

      <div className="cc-card p-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5E6B62] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search donors by business name or address..."
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-[#E2EAE4]"
          />
        </div>
      </div>

      {paged.length === 0 ? (
        <EmptyState icon={Utensils} title="No donors found" description="Registered donors will appear here." />
      ) : (
        <div className="cc-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6FAF7] border-b border-[#E2EAE4] text-[#5E6B62] uppercase">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Donations</th>
                <th className="px-4 py-3">Meals Shared</th>
                <th className="px-4 py-3">Status</th>
                {canSuspend && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2EAE4]">
              {paged.map((d) => {
                const prof = state.profiles.find((p) => p.id === d.user_id);
                const actualCount = state.donations.filter((don) => don.donor_id === d.user_id).length;
                return (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-bold text-[#17231B]">{d.business_name}</td>
                    <td className="px-4 py-3 text-[#5E6B62]">{d.business_type}</td>
                    <td className="px-4 py-3">{actualCount}</td>
                    <td className="px-4 py-3">{d.total_meals_shared}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={prof?.is_suspended ? 'REJECTED' : 'VERIFIED'} />
                    </td>
                    {canSuspend && prof && (
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleSuspend(prof)}
                          className={`text-xs font-semibold inline-flex items-center gap-1 ${
                            prof.is_suspended ? 'text-[#168A36]' : 'text-[#DC4545]'
                          }`}
                        >
                          {prof.is_suspended ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
                          {prof.is_suspended ? 'Reactivate' : 'Suspend'}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const NgosPage: React.FC = () => {
  const { state } = useAdminAuth();
  const [search, setSearch] = useState('');

  const ngos = state.ngoProfiles.filter((n) =>
    !search.trim() || n.organisation_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
          <Building2 className="w-6 h-6 text-[#168A36]" />
          <span>NGO Directory & Performance</span>
        </h1>
      </div>

      <div className="cc-card p-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5E6B62] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search NGOs..."
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-[#E2EAE4]"
          />
        </div>
      </div>

      {ngos.length === 0 ? (
        <EmptyState icon={Building2} title="No NGOs found" description="Registered NGOs will appear here." />
      ) : (
        <div className="cc-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6FAF7] border-b border-[#E2EAE4] text-[#5E6B62] uppercase">
              <tr>
                <th className="px-4 py-3">Organisation</th>
                <th className="px-4 py-3">Reg #</th>
                <th className="px-4 py-3">Accepted</th>
                <th className="px-4 py-3">Received</th>
                <th className="px-4 py-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2EAE4]">
              {ngos.map((n) => {
                const accepted = state.donations.filter((d) => d.accepted_ngo_id === n.user_id);
                const received = accepted.filter((d) => d.status === 'COMPLETED');
                return (
                  <tr key={n.id}>
                    <td className="px-4 py-3 font-bold text-[#17231B]">{n.organisation_name}</td>
                    <td className="px-4 py-3 text-[#5E6B62]">{n.registration_number}</td>
                    <td className="px-4 py-3">{accepted.length}</td>
                    <td className="px-4 py-3">{received.length}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={n.verification_status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const VolunteersPage: React.FC = () => {
  const { state, hasPermission, refreshState } = useAdminAuth();
  const canSuspend = hasPermission('can_suspend_users');

  const handleSuspend = async (prof: Profile) => {
    const reason = window.prompt(`Reason to ${prof.is_suspended ? 'reactivate' : 'suspend'} ${prof.full_name}:`);
    if (!reason) return;
    await toggleUserSuspensionWithAudit(prof, reason);
    await refreshState();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
          <Truck className="w-6 h-6 text-[#168A36]" />
          <span>Volunteer Fleet</span>
        </h1>
      </div>

      {state.volunteerProfiles.length === 0 ? (
        <EmptyState icon={Truck} title="No volunteers registered" description="Volunteer profiles will appear here." />
      ) : (
        <div className="cc-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6FAF7] border-b border-[#E2EAE4] text-[#5E6B62] uppercase">
              <tr>
                <th className="px-4 py-3">Volunteer</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Completed</th>
                <th className="px-4 py-3">Distance</th>
                <th className="px-4 py-3">GPS Consent</th>
                {canSuspend && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2EAE4]">
              {state.volunteerProfiles.map((v) => {
                const prof = state.profiles.find((p) => p.id === v.user_id);
                return (
                  <tr key={v.id}>
                    <td className="px-4 py-3 font-bold text-[#17231B]">{prof?.full_name || v.user_id}</td>
                    <td className="px-4 py-3">{v.vehicle_type}</td>
                    <td className="px-4 py-3">{v.total_pickups}</td>
                    <td className="px-4 py-3">{v.total_distance_km} km</td>
                    <td className="px-4 py-3">{v.tracking_consent ? 'Granted' : 'Not Granted'}</td>
                    {canSuspend && prof && (
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleSuspend(prof)}
                          className={`text-xs font-semibold ${
                            prof.is_suspended ? 'text-[#168A36]' : 'text-[#DC4545]'
                          }`}
                        >
                          {prof.is_suspended ? 'Reactivate' : 'Suspend'}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
