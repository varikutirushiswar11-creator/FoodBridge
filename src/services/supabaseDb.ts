import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type {
  ComplaintStatus,
  DatabaseState,
  Donation,
  NgoProfile,
  PlatformSettings,
  Profile,
  VerificationStatus,
  VolunteerTask,
} from '../types';

export const EMPTY_DATABASE_STATE: DatabaseState = {
  profiles: [],
  donorProfiles: [],
  ngoProfiles: [],
  volunteerProfiles: [],
  donations: [],
  volunteerTasks: [],
  deliveryOtps: [],
  notifications: [],
  donationHistory: [],
  traceabilityLogs: [],
  complaints: [],
  platformSettings: {
    food_categories: [
      'Rice',
      'Biryani',
      'Curries',
      'Vegetables',
      'Fruits',
      'Bakery',
      'Snacks',
      'Packaged Food',
      'Other',
    ],
    otp_expiry_minutes: 30,
    volunteer_reward_points_per_delivery: 50,
    notifications_enabled: {
      email: true,
      realtime: true,
      expiry_warning_minutes: 90,
    },
  },
};

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.'
    );
  }
  return supabase;
}

export async function fetchSupabaseState(user: Profile): Promise<DatabaseState> {
  const client = requireSupabase();

  const [
    profilesRes,
    donorRes,
    ngoRes,
    volRes,
    donationsRes,
    imagesRes,
    tasksRes,
    notifsRes,
    historyRes,
    complaintsRes,
    docsRes,
    settingsRes,
    traceRes,
  ] = await Promise.all([
    client.from('profiles').select('*'),
    client.from('donor_profiles').select('*'),
    client.from('ngo_profiles').select('*'),
    client.from('volunteer_profiles').select('*'),
    client.from('donations').select('*').order('created_at', { ascending: false }),
    client.from('donation_images').select('*').eq('is_primary', true),
    client.from('volunteer_tasks').select('*').order('assigned_at', { ascending: false }),
    client
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    client.from('donation_history').select('*').order('created_at', { ascending: false }),
    client.from('complaints').select('*').order('created_at', { ascending: false }),
    client.from('ngo_documents').select('*'),
    client.from('platform_settings').select('*'),
    client.from('food_traceability_logs').select('*').order('recorded_at', { ascending: false }),
  ]);

  if (donationsRes.error) {
    throw new Error(`Failed to load donations from Supabase: ${donationsRes.error.message}`);
  }

  const profiles = (profilesRes.data || []) as Profile[];
  const donorProfiles = (donorRes.data || []) as DatabaseState['donorProfiles'];
  const rawNgos = (ngoRes.data || []) as NgoProfile[];
  const docs = (docsRes.data || []) as Array<{
    id: string;
    ngo_profile_id: string;
    document_type: 'REGISTRATION_CERTIFICATE' | 'ID_PROOF' | 'ADDRESS_PROOF';
    file_name: string;
    file_path: string;
    mime_type: string;
    file_size_bytes: number;
    uploaded_at: string;
  }>;

  const ngoProfiles: NgoProfile[] = rawNgos.map((n) => ({
    ...n,
    documents: docs
      .filter((d) => d.ngo_profile_id === n.id)
      .map((d) => ({
        id: d.id,
        ngo_profile_id: d.ngo_profile_id,
        document_type: d.document_type,
        file_name: d.file_name,
        file_url: d.file_path,
        mime_type: d.mime_type,
        file_size_bytes: d.file_size_bytes,
        uploaded_at: d.uploaded_at,
      })),
  }));

  const imageMap = new Map<string, string>();
  (imagesRes.data || []).forEach((img: { donation_id: string; image_url: string }) => {
    imageMap.set(img.donation_id, img.image_url);
  });

  const donorMap = new Map(donorProfiles.map((d) => [d.user_id, d]));
  const ngoMap = new Map(ngoProfiles.map((n) => [n.user_id, n]));
  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  const donations: Donation[] = (donationsRes.data || []).map((row: Record<string, unknown>) => {
    const donorId = String(row.donor_id);
    const ngoId = row.accepted_ngo_id ? String(row.accepted_ngo_id) : undefined;
    const donorProf = donorMap.get(donorId);
    const ngoProf = ngoId ? ngoMap.get(ngoId) : undefined;
    return {
      ...(row as unknown as Donation),
      donor_name: donorProf?.business_name || profileMap.get(donorId)?.full_name || 'Donor',
      accepted_ngo_name: ngoProf?.organisation_name,
      accepted_ngo_address: ngoProf?.full_address,
      accepted_ngo_lat: ngoProf?.latitude,
      accepted_ngo_lng: ngoProf?.longitude,
      image_url: imageMap.get(String(row.id)) || '',
    };
  });

  const settings = structuredClone(EMPTY_DATABASE_STATE.platformSettings);
  (settingsRes.data || []).forEach((s: { key: string; value: unknown }) => {
    if (s.key === 'otp_expiry_minutes' && typeof s.value === 'number') {
      settings.otp_expiry_minutes = s.value;
    } else if (s.key === 'volunteer_reward_points_per_delivery' && typeof s.value === 'number') {
      settings.volunteer_reward_points_per_delivery = s.value;
    }
  });

  return {
    profiles,
    donorProfiles,
    ngoProfiles,
    volunteerProfiles: (volRes.data || []) as DatabaseState['volunteerProfiles'],
    donations,
    volunteerTasks: (tasksRes.data || []) as VolunteerTask[],
    deliveryOtps: [],
    notifications: (notifsRes.data || []) as DatabaseState['notifications'],
    donationHistory: (historyRes.data || []) as DatabaseState['donationHistory'],
    traceabilityLogs: (traceRes.data || []) as DatabaseState['traceabilityLogs'],
    complaints: (complaintsRes.data || []).map((c: Record<string, unknown>) => ({
      ...(c as unknown as DatabaseState['complaints'][number]),
      reporter_name: profileMap.get(String(c.reporter_id))?.full_name || 'User',
    })),
    platformSettings: settings,
  };
}

export async function uploadDonationImageToStorage(userId: string, file: File): Promise<string> {
  const client = requireSupabase();
  const ext = file.name.split('.').pop() || 'jpg';
  const filePath = `${userId}/${Date.now()}.${ext}`;
  const { error } = await client.storage.from('donation-images').upload(filePath, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    throw new Error(`Image upload failed: ${error.message}`);
  }
  const { data } = client.storage.from('donation-images').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function createDonationSupabase(
  donorId: string,
  payload: Omit<Donation, 'id' | 'donor_id' | 'donor_name' | 'status' | 'created_at' | 'updated_at'>,
  imageFile: File | null
): Promise<Donation> {
  const client = requireSupabase();

  let imageUrl = payload.image_url;
  if (imageFile) {
    imageUrl = await uploadDonationImageToStorage(donorId, imageFile);
  }

  const { data, error } = await client
    .from('donations')
    .insert({
      donor_id: donorId,
      food_name: payload.food_name,
      food_category: payload.food_category,
      quantity_kg: payload.quantity_kg,
      estimated_servings: payload.estimated_servings,
      prepared_at: payload.prepared_at,
      available_until: payload.available_until,
      storage_condition: payload.storage_condition,
      pickup_address: payload.pickup_address,
      pickup_latitude: payload.pickup_latitude,
      pickup_longitude: payload.pickup_longitude,
      special_instructions: payload.special_instructions,
      contact_phone: payload.contact_phone,
      ai_classification: payload.ai_classification,
      ai_suggested_category: payload.ai_suggested_category,
      ai_suggested_name: payload.ai_suggested_name,
      ai_confidence: payload.ai_confidence,
      ai_image_quality: payload.ai_image_quality,
      ai_visible_observations: payload.ai_visible_observations ?? [],
      safety_acknowledged: payload.safety_acknowledged,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to save donation to database.');
  }

  if (imageUrl) {
    await client.from('donation_images').insert({
      donation_id: data.id,
      image_url: imageUrl,
      is_primary: true,
    });
  }

  return { ...(data as Donation), donor_name: '', image_url: imageUrl };
}

export async function updateDonationSupabase(
  donationId: string,
  updates: Partial<Donation>
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('donations')
    .update({
      food_name: updates.food_name,
      estimated_servings: updates.estimated_servings,
    })
    .eq('id', donationId);
  if (error) throw new Error(error.message);
}

export async function cancelDonationSupabase(donationId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('donations')
    .update({ status: 'CANCELLED' })
    .eq('id', donationId);
  if (error) throw new Error(error.message);
}

export async function acceptDonationSupabase(donationId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('accept_donation_transactional', {
    p_donation_id: donationId,
  });
  if (error) throw new Error(error.message);
}

export async function assignVolunteerTaskSupabase(
  donationId: string,
  distanceKm: number,
  durationMin: number
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('assign_volunteer_task', {
    p_donation_id: donationId,
    p_distance_km: distanceKm,
    p_duration_min: durationMin,
  });
  if (error) throw new Error(error.message);
}

export async function advanceVolunteerTaskSupabase(
  taskId: string,
  donationId: string,
  nextStatus: 'EN_ROUTE_PICKUP' | 'PICKED_UP' | 'EN_ROUTE_DELIVERY'
): Promise<{ generatedOtp?: string }> {
  const client = requireSupabase();
  const taskUpdate: Record<string, unknown> = { status: nextStatus };
  if (nextStatus === 'PICKED_UP') {
    taskUpdate.picked_up_at = new Date().toISOString();
  }
  const { error: taskErr } = await client
    .from('volunteer_tasks')
    .update(taskUpdate)
    .eq('id', taskId);
  if (taskErr) throw new Error(taskErr.message);

  const donationStatus =
    nextStatus === 'EN_ROUTE_PICKUP' ? 'PICKUP_IN_PROGRESS' : 'PICKED_UP';
  const { error: donErr } = await client
    .from('donations')
    .update({ status: donationStatus })
    .eq('id', donationId);
  if (donErr) throw new Error(donErr.message);

  if (nextStatus === 'PICKED_UP') {
    const { data, error: otpErr } = await client.rpc('generate_delivery_otp', {
      p_task_id: taskId,
    });
    if (otpErr) throw new Error(otpErr.message);
    return { generatedOtp: (data as { otp?: string } | null)?.otp };
  }

  return {};
}

export async function verifyDeliveryOtpSupabase(taskId: string, otp: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('verify_delivery_otp', {
    p_task_id: taskId,
    p_otp: otp,
  });
  if (error) throw new Error(error.message);
}

export async function adminVerifyNgoSupabase(
  ngoProfileId: string,
  status: VerificationStatus,
  reason?: string
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_verify_ngo', {
    p_ngo_profile_id: ngoProfileId,
    p_status: status,
    p_reason: reason || null,
  });
  if (error) throw new Error(error.message);
}

export async function uploadNgoDocumentSupabase(
  userId: string,
  ngoProfileId: string,
  docType: 'REGISTRATION_CERTIFICATE' | 'ID_PROOF' | 'ADDRESS_PROOF',
  file: File
): Promise<void> {
  const client = requireSupabase();
  const path = `${userId}/${docType}_${Date.now()}_${file.name}`;
  const { error: uploadErr } = await client.storage.from('ngo-documents').upload(path, file);
  if (uploadErr) throw new Error(uploadErr.message);

  const { error: insErr } = await client.from('ngo_documents').insert({
    ngo_profile_id: ngoProfileId,
    document_type: docType,
    file_path: path,
    file_name: file.name,
    mime_type: file.type || 'application/pdf',
    file_size_bytes: file.size,
  });
  if (insErr) throw new Error(insErr.message);
}

export async function updateNgoRegistrationSupabase(
  userId: string,
  updates: Partial<NgoProfile>
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('ngo_profiles')
    .update({
      organisation_name: updates.organisation_name,
      organisation_type: updates.organisation_type,
      registration_number: updates.registration_number,
      full_address: updates.full_address,
    })
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function adminToggleUserSuspensionSupabase(
  targetUserId: string,
  currentlySuspended: boolean
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('profiles')
    .update({ is_suspended: !currentlySuspended })
    .eq('id', targetUserId);
  if (error) throw new Error(error.message);
}

export async function markNotificationReadSupabase(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function markAllNotificationsReadSupabase(userId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function fileComplaintSupabase(
  reporterId: string,
  payload: { donation_id?: string; reason: string; description: string }
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('complaints').insert({
    reporter_id: reporterId,
    donation_id: payload.donation_id || null,
    reason: payload.reason,
    description: payload.description,
  });
  if (error) throw new Error(error.message);
}

export async function adminUpdateComplaintSupabase(
  complaintId: string,
  status: ComplaintStatus,
  adminNotes: string
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('complaints')
    .update({ status, admin_notes: adminNotes })
    .eq('id', complaintId);
  if (error) throw new Error(error.message);
}

export async function adminUpdatePlatformSettingsSupabase(
  settings: PlatformSettings
): Promise<void> {
  const client = requireSupabase();
  const updates = [
    { key: 'otp_expiry_minutes', value: settings.otp_expiry_minutes },
    {
      key: 'volunteer_reward_points_per_delivery',
      value: settings.volunteer_reward_points_per_delivery,
    },
  ];
  const { error } = await client.from('platform_settings').upsert(updates);
  if (error) throw new Error(error.message);
}
