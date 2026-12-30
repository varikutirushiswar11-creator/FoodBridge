import React, { useState } from 'react';
import { AlertTriangle, Search, ShieldOff, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { adminRemoveInvalidUser, adminToggleUserSuspension } from '../../services/foodbridgeService';
import { validateRealAddress } from '../../utils/geo';
import type { UserRole } from '../../types';

export const AdminUsersPage: React.FC = () => {
  const { db, refreshDb } = useAuth();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [cleaning, setCleaning] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const getAddressForUser = (userId: string, role: UserRole): string => {
    if (role === 'DONOR') return db.donorProfiles.find((d) => d.user_id === userId)?.address || '';
    if (role === 'NGO') return db.ngoProfiles.find((n) => n.user_id === userId)?.full_address || '';
    if (role === 'VOLUNTEER') return db.volunteerProfiles.find((v) => v.user_id === userId)?.address || '';
    return '';
  };

  const invalidAddressUsers = db.profiles.filter((u) => {
    if (u.role === 'ADMIN') return false;
    const addr = getAddressForUser(u.id, u.role);
    return !validateRealAddress(addr).valid;
  });

  const handleRemoveAllInvalid = async () => {
    if (invalidAddressUsers.length === 0) return;
    setCleaning(true);
    setActionError('');
    setActionSuccess('');
    try {
      for (const u of invalidAddressUsers) {
        await adminRemoveInvalidUser(u.id);
      }
      await refreshDb();
      setActionSuccess(`Removed ${invalidAddressUsers.length} invalid-address user(s).`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to remove users.');
    } finally {
      setCleaning(false);
    }
  };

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B]">User Management</h1>
          <p className="text-sm text-[#68746C]">
            Search, filter, and manage Donors, NGOs, Volunteers, and Admins.
          </p>
        </div>
        {invalidAddressUsers.length > 0 && (
          <button
            type="button"
            disabled={cleaning}
            onClick={() => void handleRemoveAllInvalid()}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#FDECEC] text-[#DC4545] hover:bg-[#FAD4D4] inline-flex items-center gap-1.5 self-start"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>
              {cleaning
                ? 'Removing...'
                : `Remove ${invalidAddressUsers.length} Invalid-Address User(s)`}
            </span>
          </button>
        )}
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F5C2C2] text-[#DC4545] text-xs font-medium">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] text-[#075C27] text-xs font-medium">
          {actionSuccess}
        </div>
      )}

      {actionError && (
        <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F5C2C2] text-[#DC4545] text-xs font-medium">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] text-[#075C27] text-xs font-medium">
          {actionSuccess}
        </div>
      )}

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

      {actionError && (
        <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F5C2C2] text-[#DC4545] text-xs font-medium">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] text-[#075C27] text-xs font-medium">
          {actionSuccess}
        </div>
      )}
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

      {actionError && (
        <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F5C2C2] text-[#DC4545] text-xs font-medium">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] text-[#075C27] text-xs font-medium">
          {actionSuccess}
        </div>
      )}

      <div className="fb-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F7FAF8] border-b border-[#E4EBE5] text-xs text-[#68746C] uppercase">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Address</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4EBE5]">
            {filtered.map((u) => {
              const userAddr = getAddressForUser(u.id, u.role);
              const addrValid = u.role === 'ADMIN' || validateRealAddress(userAddr).valid;
              return (
              <tr key={u.id} className="hover:bg-[#F7FAF8]">
                <td className="px-4 py-3 font-semibold text-[#17231B]">{u.full_name}</td>
                <td className="px-4 py-3 text-[#68746C]">{u.email}</td>
                <td className="px-4 py-3 text-xs">
                  {u.role === 'ADMIN' ? (
                    <span className="text-[#68746C]">—</span>
                  ) : addrValid ? (
                    <span className="text-[#17231B]">{userAddr}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDECEC] text-[#DC4545] font-semibold">
                      <AlertTriangle className="w-3 h-3" /> Invalid ({userAddr || 'Empty'})
                    </span>
                  )}
                </td>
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
                    <div className="inline-flex items-center gap-3">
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
                      <button
                        onClick={async () => {
                          setActionError('');
                          setActionSuccess('');
                          try {
                            await adminRemoveInvalidUser(u.id);
                            await refreshDb();
                            setActionSuccess(`Removed ${u.full_name}.`);
                          } catch (err) {
                            setActionError(
                              err instanceof Error ? err.message : 'Failed to remove user.'
                            );
                          }
                        }}
                        className="text-xs font-semibold text-[#DC4545] hover:underline inline-flex items-center gap-1"
                        title="Remove user"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F5C2C2] text-[#DC4545] text-xs font-medium">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] text-[#075C27] text-xs font-medium">
          {actionSuccess}
        </div>
      )}
    </div>
  );
};
