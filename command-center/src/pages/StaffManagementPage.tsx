import React, { useState } from 'react';
import { Lock, UserCog } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import {
  DEFAULT_ROLE_PERMISSIONS,
  updateStaffPermissionsWithAudit,
} from '../services/commandCenterService';
import type { AdminPermissions, AdminStaffRole } from '../types';

const STAFF_ROLES: AdminStaffRole[] = [
  'SUPER_ADMIN',
  'OPERATIONS_MANAGER',
  'VERIFICATION_OFFICER',
  'SUPPORT_OFFICER',
  'ANALYTICS_OFFICER',
];

export const StaffManagementPage: React.FC = () => {
  const { state, hasPermission, refreshState } = useAdminAuth();
  const canManageStaff = hasPermission('can_manage_staff');

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [role, setRole] = useState<AdminStaffRole>('ANALYTICS_OFFICER');
  const [perms, setPerms] = useState<Omit<AdminPermissions, 'id' | 'admin_user_id'>>(
    DEFAULT_ROLE_PERMISSIONS.ANALYTICS_OFFICER
  );
  const [reason, setReason] = useState('');

  const adminUsers = state.profiles.filter((p) => p.role === 'ADMIN');

  const startEdit = (userId: string) => {
    const prof = state.adminProfiles.find((a) => a.user_id === userId);
    const existingPerms = state.adminPermissions.find((p) => p.admin_user_id === userId);
    const r = prof?.staff_role || 'OPERATIONS_MANAGER';
    setEditingUserId(userId);
    setRole(r);
    setPerms(
      existingPerms
        ? {
            can_verify_ngos: existingPerms.can_verify_ngos,
            can_suspend_users: existingPerms.can_suspend_users,
            can_intervene_donations: existingPerms.can_intervene_donations,
            can_resolve_complaints: existingPerms.can_resolve_complaints,
            can_manage_staff: existingPerms.can_manage_staff,
            can_export_reports: existingPerms.can_export_reports,
            can_view_precise_locations: existingPerms.can_view_precise_locations,
          }
        : DEFAULT_ROLE_PERMISSIONS[r]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserId) return;
    await updateStaffPermissionsWithAudit(editingUserId, role, perms, reason || 'Role update');
    await refreshState();
    setEditingUserId(null);
    setReason('');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
            <UserCog className="w-6 h-6 text-[#168A36]" />
            <span>Staff &amp; Permission Management</span>
          </h1>
          <p className="text-xs text-[#5E6B62]">
            Least-privilege RBAC. Only Super Admins can modify administrative roles and permissions.
          </p>
        </div>
        {!canManageStaff && (
          <span className="px-3 py-1 rounded-lg bg-[#FFF5E5] text-[#B87300] text-xs inline-flex items-center gap-1">
            <Lock className="w-3.5 h-3.5" /> Read-only
          </span>
        )}
      </div>

      <div className="cc-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F6FAF7] border-b border-[#E2EAE4] text-[#5E6B62] uppercase">
            <tr>
              <th className="px-4 py-3">Staff Member</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Staff Role</th>
              <th className="px-4 py-3">Status</th>
              {canManageStaff && <th className="px-4 py-3 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2EAE4]">
            {adminUsers.map((u) => {
              const adm = state.adminProfiles.find((a) => a.user_id === u.id);
              return (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-bold text-[#17231B]">{u.full_name}</td>
                  <td className="px-4 py-3 text-[#5E6B62]">{u.email}</td>
                  <td className="px-4 py-3 font-semibold text-[#075C27]">
                    {(adm?.staff_role || 'SUPER_ADMIN').replace(/_/g, ' ')}
                  </td>
                  <td className="px-4 py-3">{u.is_active ? 'Active' : 'Inactive'}</td>
                  {canManageStaff && (
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => startEdit(u.id)}
                        className="text-xs font-semibold text-[#075C27] hover:underline"
                      >
                        Configure RBAC
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editingUserId && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="cc-card p-6 max-w-md w-full space-y-4">
            <h2 className="text-base font-bold text-[#17231B]">Update Staff Role &amp; Permissions</h2>
            <div>
              <label className="block text-xs font-semibold mb-1">Staff Role</label>
              <select
                value={role}
                onChange={(e) => {
                  const r = e.target.value as AdminStaffRole;
                  setRole(r);
                  setPerms(DEFAULT_ROLE_PERMISSIONS[r]);
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E2EAE4] bg-white"
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 text-xs">
              {(Object.keys(perms) as Array<keyof typeof perms>).map((k) => (
                <label key={k} className="flex items-center justify-between p-2 rounded-lg bg-[#F6FAF7]">
                  <span>{k.replace(/_/g, ' ')}</span>
                  <input
                    type="checkbox"
                    checked={perms[k]}
                    onChange={(e) => setPerms({ ...perms, [k]: e.target.checked })}
                  />
                </label>
              ))}
            </div>

            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Audit reason for permission change"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#E2EAE4]"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingUserId(null)}
                className="cc-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="cc-btn-primary px-4 py-2 text-xs">
                Save &amp; Log
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
