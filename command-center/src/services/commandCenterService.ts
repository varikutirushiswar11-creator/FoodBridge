import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AdminAuditLog,
  AdminNotification,
  AdminPermissions,
  AdminProfile,
  AdminStaffRole,
  CommandCenterState,
  Complaint,
  ComplaintStatus,
  Donation,
  DonationStatus,
  DonorProfile,
  NgoDocument,
  NgoProfile,
  NotificationPriority,
  Profile,
  SystemIncident,
  VerificationStatus,
  VolunteerProfile,
  VolunteerTask,
} from '../types';

export const EMPTY_COMMAND_CENTER_STATE: CommandCenterState = {
  profiles: [],
  adminProfiles: [],
  adminPermissions: [],
  donorProfiles: [],
  ngoProfiles: [],
  volunteerProfiles: [],
  donations: [],
  volunteerTasks: [],
  complaints: [],
  auditLogs: [],
  adminNotifications: [],
  systemIncidents: [],
  platformSettings: [],
};

export const DEFAULT_ROLE_PERMISSIONS: Record<
  AdminStaffRole,
  Omit<AdminPermissions, 'id' | 'admin_user_id'>
> = {
  SUPER_ADMIN: {
    can_verify_ngos: true,
    can_suspend_users: true,
    can_intervene_donations: true,
    can_resolve_complaints: true,
    can_manage_staff: true,
    can_export_reports: true,
    can_view_precise_locations: true,
  },
  OPERATIONS_MANAGER: {
    can_verify_ngos: true,
    can_suspend_users: true,
    can_intervene_donations: true,
    can_resolve_complaints: true,
    can_manage_staff: false,
    can_export_reports: true,
    can_view_precise_locations: true,
  },
  VERIFICATION_OFFICER: {
    can_verify_ngos: true,
    can_suspend_users: false,
    can_intervene_donations: false,
    can_resolve_complaints: false,
    can_manage_staff: false,
    can_export_reports: false,
    can_view_precise_locations: false,
  },
  SUPPORT_OFFICER: {
    can_verify_ngos: false,
    can_suspend_users: false,
    can_intervene_donations: false,
    can_resolve_complaints: true,
    can_manage_staff: false,
    can_export_reports: false,
    can_view_precise_locations: false,
  },
  ANALYTICS_OFFICER: {
    can_verify_ngos: false,
    can_suspend_users: false,
    can_intervene_donations: false,
    can_resolve_complaints: false,
    can_manage_staff: false,
    can_export_reports: true,
    can_view_precise_locations: false,
  },
};

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in command-center/.env.'
    );
  }
  return supabase;
}

export async function fetchCommandCenterState(): Promise<CommandCenterState> {
  const client = requireClient();

  const [
    profilesRes,
    adminProfRes,
    adminPermRes,
    donorRes,
    ngoRes,
    docsRes,
    volRes,
    donationsRes,
    tasksRes,
    complaintsRes,
    auditRes,
    notifRes,
    incidentsRes,
    settingsRes,
  ] = await Promise.all([
    client.from('profiles').select('*').order('created_at', { ascending: false }),
    client.from('admin_profiles').select('*'),
    client.from('admin_permissions').select('*'),
    client.from('donor_profiles').select('*'),
    client.from('ngo_profiles').select('*').order('created_at', { ascending: false }),
    client.from('ngo_documents').select('*'),
    client.from('volunteer_profiles').select('*'),
    client.from('donations').select('*').order('created_at', { ascending: false }),
    client.from('volunteer_tasks').select('*').order('assigned_at', { ascending: false }),
    client.from('complaints').select('*').order('created_at', { ascending: false }),
    client.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(200),
    client.from('admin_notifications').select('*').order('created_at', { ascending: false }),
    client.from('system_incidents').select('*').order('created_at', { ascending: false }),
    client.from('platform_settings').select('*'),
  ]);

  if (donationsRes.error) {
    throw new Error(`Supabase query failed: ${donationsRes.error.message}`);
  }

  const profiles = (profilesRes.data || []) as Profile[];
  const donorProfiles = (donorRes.data || []) as DonorProfile[];
  const rawNgos = (ngoRes.data || []) as NgoProfile[];
  const docs = (docsRes.data || []) as NgoDocument[];
  const volunteerProfiles = (volRes.data || []) as VolunteerProfile[];

  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const donorMap = new Map(donorProfiles.map((d) => [d.user_id, d]));
  const ngoMap = new Map(rawNgos.map((n) => [n.user_id, n]));

  const ngoProfiles: NgoProfile[] = rawNgos.map((n) => ({
    ...n,
    documents: docs.filter((d) => d.ngo_profile_id === n.id),
  }));

  const donations: Donation[] = (donationsRes.data || []).map((d: Record<string, unknown>) => {
    const donorId = String(d.donor_id);
    const ngoId = d.accepted_ngo_id ? String(d.accepted_ngo_id) : null;
    const donor = donorMap.get(donorId);
    const ngo = ngoId ? ngoMap.get(ngoId) : undefined;
    return {
      ...(d as unknown as Donation),
      donor_name: donor?.business_name || profileMap.get(donorId)?.full_name || 'Donor',
      accepted_ngo_name: ngo?.organisation_name,
      accepted_ngo_address: ngo?.full_address,
      accepted_ngo_lat: ngo?.latitude,
      accepted_ngo_lng: ngo?.longitude,
    };
  });

  const volunteerTasks: VolunteerTask[] = (tasksRes.data || []).map((t: Record<string, unknown>) => ({
    ...(t as unknown as VolunteerTask),
    volunteer_name: profileMap.get(String(t.volunteer_id))?.full_name || 'Volunteer',
  }));

  const complaints: Complaint[] = (complaintsRes.data || []).map((c: Record<string, unknown>) => ({
    ...(c as unknown as Complaint),
    reporter_name: profileMap.get(String(c.reporter_id))?.full_name || 'User',
  }));

  return {
    profiles,
    adminProfiles: (adminProfRes.data || []) as AdminProfile[],
    adminPermissions: (adminPermRes.data || []) as AdminPermissions[],
    donorProfiles,
    ngoProfiles,
    volunteerProfiles,
    donations,
    volunteerTasks,
    complaints,
    auditLogs: (auditRes.data || []) as AdminAuditLog[],
    adminNotifications: (notifRes.data || []) as AdminNotification[],
    systemIncidents: (incidentsRes.data || []) as SystemIncident[],
    platformSettings: (settingsRes.data || []) as CommandCenterState['platformSettings'],
  };
}

export async function logAuditAction(
  action: string,
  targetTable: string,
  targetId: string,
  previousValues?: Record<string, unknown> | null,
  newValues?: Record<string, unknown> | null,
  reason?: string | null
): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc('log_admin_action', {
    p_action: action,
    p_target_table: targetTable,
    p_target_id: targetId,
    p_previous_values: previousValues ?? null,
    p_new_values: newValues ?? null,
    p_reason: reason ?? null,
  });
  if (error) throw new Error(`Audit log failed: ${error.message}`);
}

export async function getSignedDocumentUrl(filePath: string): Promise<string> {
  const client = requireClient();
  const { data, error } = await client.storage
    .from('ngo-documents')
    .createSignedUrl(filePath, 120);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate signed document URL.');
  }
  return data.signedUrl;
}

export async function verifyNgoWithAudit(
  ngo: NgoProfile,
  status: VerificationStatus,
  reason?: string
): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc('admin_verify_ngo', {
    p_ngo_profile_id: ngo.id,
    p_status: status,
    p_reason: reason || null,
  });
  if (error) throw new Error(error.message);

  await logAuditAction(
    status === 'VERIFIED' ? 'NGO_APPROVED' : 'NGO_REJECTED',
    'ngo_profiles',
    ngo.id,
    { verification_status: ngo.verification_status },
    { verification_status: status },
    reason || null
  );
}

export async function toggleUserSuspensionWithAudit(
  targetUser: Profile,
  reason: string
): Promise<void> {
  const client = requireClient();
  if (targetUser.role === 'ADMIN') {
    throw new Error('Use Staff Management to deactivate an administrator.');
  }
  const nextState = !targetUser.is_suspended;
  const { error } = await client
    .from('profiles')
    .update({ is_suspended: nextState })
    .eq('id', targetUser.id);
  if (error) throw new Error(error.message);

  await logAuditAction(
    nextState ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
    'profiles',
    targetUser.id,
    { is_suspended: targetUser.is_suspended },
    { is_suspended: nextState },
    reason
  );
}

export async function interveneDonationWithAudit(
  donation: Donation,
  nextStatus: DonationStatus,
  reason: string
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('donations')
    .update({ status: nextStatus })
    .eq('id', donation.id);
  if (error) throw new Error(error.message);

  await logAuditAction(
    'DONATION_INTERVENTION',
    'donations',
    donation.id,
    { status: donation.status },
    { status: nextStatus },
    reason
  );
}

export async function updateComplaintWithAudit(
  complaint: Complaint,
  updates: {
    status: ComplaintStatus;
    priority?: NotificationPriority;
    assigned_to?: string | null;
    escalation_level?: number;
    admin_notes?: string;
  }
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('complaints')
    .update(updates)
    .eq('id', complaint.id);
  if (error) throw new Error(error.message);

  await logAuditAction(
    'COMPLAINT_UPDATED',
    'complaints',
    complaint.id,
    { status: complaint.status, priority: complaint.priority },
    updates as Record<string, unknown>,
    updates.admin_notes || null
  );
}

export async function resolveAdminNotification(notificationId: string, adminId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('admin_notifications')
    .update({
      is_resolved: true,
      resolved_by: adminId,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', notificationId);
  if (error) throw new Error(error.message);
}

export async function updateStaffPermissionsWithAudit(
  adminUserId: string,
  staffRole: AdminStaffRole,
  perms: Omit<AdminPermissions, 'id' | 'admin_user_id'>,
  reason: string
): Promise<void> {
  const client = requireClient();
  const { error: roleErr } = await client
    .from('admin_profiles')
    .upsert({ user_id: adminUserId, staff_role: staffRole }, { onConflict: 'user_id' });
  if (roleErr) throw new Error(roleErr.message);

  const { error: permErr } = await client
    .from('admin_permissions')
    .upsert({ admin_user_id: adminUserId, ...perms }, { onConflict: 'admin_user_id' });
  if (permErr) throw new Error(permErr.message);

  await logAuditAction(
    'STAFF_PERMISSIONS_UPDATED',
    'admin_permissions',
    adminUserId,
    null,
    { staff_role: staffRole, ...perms },
    reason
  );
}

export async function runLiveHealthChecks(): Promise<{
  supabaseDb: { ok: boolean; latencyMs: number; error?: string };
  supabaseStorage: { ok: boolean; error?: string };
  aiService: { ok: boolean; detail: string };
}> {
  const dbStart = performance.now();
  let supabaseDb: { ok: boolean; latencyMs: number; error?: string } = {
    ok: false,
    latencyMs: 0,
    error: 'Not configured',
  };
  let supabaseStorage: { ok: boolean; error?: string } = {
    ok: false,
    error: 'Not configured',
  };

  if (isSupabaseConfigured && supabase) {
    const { error: dbErr } = await supabase.from('platform_settings').select('key').limit(1);
    supabaseDb = {
      ok: !dbErr,
      latencyMs: Math.round(performance.now() - dbStart),
      error: dbErr?.message,
    };

    const { error: stErr } = await supabase.storage.getBucket('donation-images');
    supabaseStorage = {
      ok: !stErr,
      error: stErr?.message,
    };
  }

  const aiUrl = import.meta.env.VITE_AI_SERVICE_URL as string | undefined;
  let aiService = { ok: false, detail: 'VITE_AI_SERVICE_URL not set' };
  if (aiUrl) {
    try {
      const resp = await fetch(`${aiUrl}/health`, { signal: AbortSignal.timeout(4000) });
      aiService = {
        ok: resp.ok,
        detail: resp.ok ? 'FastAPI /health reachable' : `HTTP ${resp.status}`,
      };
    } catch (err) {
      aiService = { ok: false, detail: err instanceof Error ? err.message : 'Unreachable' };
    }
  }

  return { supabaseDb, supabaseStorage, aiService };
}
