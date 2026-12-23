import React, { useState } from 'react';
import { Search, ShieldOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { adminToggleUserSuspension } from '../../services/foodbridgeService';
import type { UserRole } from '../../types';

export const AdminUsersPage: React.FC = () => {
  const { db, refreshDb } = useAuth();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');

  const filtered = db.profiles.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (
      search.trim() &&
      !u.full_name.toLowerCase().includes(search.toLowerCase()) &&
      !u.email.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B]">User Management</h1>
        <p className="text-sm text-[#68746C]">
          Search, filter, and manage Donors, NGOs, Volunteers, and Admins.
        </p>
      </div>

      <div className="fb-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#68746C] absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E4EBE5]"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'ALL' | UserRole)}
          className="px-3 py-2 text-sm rounded-xl border border-[#E4EBE5] bg-white"
        >
          <option value="ALL">All Roles</option>
          <option value="DONOR">Donors</option>
          <option value="NGO">NGOs</option>
          <option value="VOLUNTEER">Volunteers</option>
          <option value="ADMIN">Admins</option>
        </select>
      </div>

      <div className="fb-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F7FAF8] border-b border-[#E4EBE5] text-xs text-[#68746C] uppercase">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4EBE5]">
            {filtered.map((u) => (
              <tr key={u.id} className="hover:bg-[#F7FAF8]">
                <td className="px-4 py-3 font-semibold text-[#17231B]">{u.full_name}</td>
                <td className="px-4 py-3 text-[#68746C]">{u.email}</td>
                <td className="px-4 py-3">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E6F5E9] text-[#075C27]">
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      u.is_suspended
                        ? 'bg-[#FDECEC] text-[#DC4545]'
                        : 'bg-[#E6F5E9] text-[#075C27]'
                    }`}
                  >
                    {u.is_suspended ? 'Suspended' : 'Active'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {u.role !== 'ADMIN' && (
                    <button
                      onClick={async () => {
                        await adminToggleUserSuspension(u.id, u.is_suspended);
                        await refreshDb();
                      }}
                      className={`text-xs font-semibold inline-flex items-center gap-1 ${
                        u.is_suspended ? 'text-[#168A36]' : 'text-[#DC4545]'
                      } hover:underline`}
                    >
                      {u.is_suspended ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" /> Restore
                        </>
                      ) : (
                        <>
                          <ShieldOff className="w-3.5 h-3.5" /> Suspend
                        </>
                      )}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
