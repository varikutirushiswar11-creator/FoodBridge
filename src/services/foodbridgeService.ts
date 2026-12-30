import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ComplaintStatus,
  DatabaseState,
  Donation,
  NgoProfile,
  PlatformSettings,
  Profile,
  UserRole,
  VerificationStatus,
} from '../types';
import {
  acceptDonationSupabase,
  adminToggleUserSuspensionSupabase,
  adminUpdateComplaintSupabase,
  adminUpdatePlatformSettingsSupabase,
  adminVerifyNgoSupabase,
  advanceVolunteerTaskSupabase,
  assignVolunteerTaskSupabase,
  cancelDonationSupabase,
  createDonationSupabase,
  EMPTY_DATABASE_STATE,
  fetchSupabaseState,
  fileComplaintSupabase,
  markAllNotificationsReadSupabase,
  markNotificationReadSupabase,
  updateDonationSupabase,
  updateNgoRegistrationSupabase,
  uploadNgoDocumentSupabase,
  verifyDeliveryOtpSupabase,
} from './supabaseDb';
import { calculateDistanceKm, estimateTravelMinutes, validateRealAddress } from '../utils/geo';
import { DEMO_DATABASE_STATE } from './demoSeed';

const LOCAL_STORAGE_KEY = 'foodbridge_demo_state_v3';
const SESSION_KEY = 'foodbridge_session_user_id';

export function normalizePhoneDigits(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function isValidPhoneNumber(phone: string): boolean {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

type Listener = () => void;
const listeners = new Set<Listener>();

function loadLocalEmptyOrPersisted(): DatabaseState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DatabaseState;
  } catch {
    // ignore
  }
  const seeded = structuredClone(DEMO_DATABASE_STATE);
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seeded));
  return seeded;
}

export function resetDemoDatabase(): void {
  const seeded = structuredClone(DEMO_DATABASE_STATE);
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seeded));
  listeners.forEach((fn) => fn());
}

function saveLocalState(state: DatabaseState): void {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn());
}

export function subscribeDb(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getLocalDbSnapshot(): DatabaseState {
  return loadLocalEmptyOrPersisted();
}

export function getStoredSessionUserId(): string | null {
  return localStorage.getItem(SESSION_KEY);
}

export function setStoredSessionUserId(userId: string | null): void {
  if (userId) {
    localStorage.setItem(SESSION_KEY, userId);
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

export async function loadDatabaseForUser(user: Profile | null): Promise<DatabaseState> {
  if (isSupabaseConfigured && supabase) {
    if (!user) return structuredClone(EMPTY_DATABASE_STATE);
    return await fetchSupabaseState(user);
  }
  return loadLocalEmptyOrPersisted();
}

export function loginLocalWithEmail(email: string): Profile {
  const db = loadLocalEmptyOrPersisted();
  const user = db.profiles.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
  if (!user) {
    throw new Error('No account found with that email address.');
  }
  if (user.is_suspended) {
    throw new Error('This account has been suspended by an administrator.');
  }
  setStoredSessionUserId(user.id);
  return user;
}

export function registerLocalAccount(input: {
  email: string;
  full_name: string;
  phone: string;
  role: Exclude<UserRole, 'ADMIN'>;
  organisationOrBusinessName?: string;
  address?: string;
  registrationNumber?: string;
  organisationType?: string;
  vehicleType?: string;
}): Profile {
  if ((input.role as string) === 'ADMIN') {
    throw new Error('Admin accounts cannot be created via public registration.');
  }
  const db = loadLocalEmptyOrPersisted();
  if (db.profiles.some((p) => p.email.toLowerCase() === input.email.trim().toLowerCase())) {
    throw new Error('An account with this email already exists.');
  }
  const canonPhone = normalizePhoneDigits(input.phone);
  if (!isValidPhoneNumber(input.phone)) {
    throw new Error('Please enter a valid 10-digit mobile number.');
  }
  if (db.profiles.some((p) => normalizePhoneDigits(p.phone) === canonPhone)) {
    throw new Error('An account with this mobile number already exists.');
  }
  const addrCheck = validateRealAddress(input.address);
  if (!addrCheck.valid) {
    throw new Error(addrCheck.reason || 'Please enter a valid physical address.');
  }

  const userId = `user-${Date.now()}`;
  const profile: Profile = {
    id: userId,
    email: input.email.trim(),
    full_name: input.full_name.trim(),
    phone: input.phone.trim(),
    role: input.role,
    is_active: true,
    is_suspended: false,
    created_at: new Date().toISOString(),
  };

  db.profiles.push(profile);

  if (input.role === 'DONOR') {
    db.donorProfiles.push({
      id: `dp-${Date.now()}`,
      user_id: userId,
      business_name: input.organisationOrBusinessName?.trim() || input.full_name.trim(),
      business_type: 'Restaurant',
      address: input.address?.trim() || 'Vijayawada, Andhra Pradesh',
      latitude: 16.5062,
      longitude: 80.648,
      total_donations: 0,
      total_meals_shared: 0,
    });
  } else if (input.role === 'NGO') {
    db.ngoProfiles.push({
      id: `ngo-${Date.now()}`,
      user_id: userId,
      organisation_name: input.organisationOrBusinessName?.trim() || input.full_name.trim(),
      organisation_type: input.organisationType || 'Trust',
      registration_number: input.registrationNumber?.trim() || '',
      contact_person: input.full_name.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      full_address: input.address?.trim() || 'Guntur, Andhra Pradesh',
      latitude: 16.3067,
      longitude: 80.4365,
      verification_status: 'PENDING',
      documents: [],
    });
  } else if (input.role === 'VOLUNTEER') {
    db.volunteerProfiles.push({
      id: `vp-${Date.now()}`,
      user_id: userId,
      vehicle_type: input.vehicleType || 'Two-Wheeler',
      is_available: true,
      total_pickups: 0,
      total_distance_km: 0,
      reward_points: 0,
    });
  }

  saveLocalState(db);
  setStoredSessionUserId(userId);
  return profile;
}

export async function createDonation(
  donorId: string,
  payload: Omit<Donation, 'id' | 'donor_id' | 'donor_name' | 'status' | 'created_at' | 'updated_at'>,
  imageFile: File | null = null
): Promise<Donation> {
  if (!payload.food_name || !payload.food_name.trim()) {
    throw new Error('Food name is required.');
  }
  if (!Number.isFinite(payload.quantity_kg) || payload.quantity_kg <= 0) {
    throw new Error('Food quantity (kg) must be greater than 0.');
  }
  if (!Number.isFinite(payload.estimated_servings) || payload.estimated_servings <= 0) {
    throw new Error('Estimated servings must be greater than 0.');
  }
  if (!isValidPhoneNumber(payload.contact_phone)) {
    throw new Error('Please provide a valid 10-digit contact phone number.');
  }
  const prepMs = new Date(payload.prepared_at).getTime();
  const untilMs = new Date(payload.available_until).getTime();
  if (Number.isNaN(prepMs) || Number.isNaN(untilMs) || untilMs <= prepMs) {
    throw new Error('"Available until" must be later than food preparation time.');
  }
  if (untilMs <= Date.now()) {
    throw new Error('Cannot submit an already expired donation.');
  }

  if (isSupabaseConfigured && supabase) {
    return await createDonationSupabase(donorId, payload, imageFile);
  }

  const db = loadLocalEmptyOrPersisted();
  const nowMs = Date.now();
  const isDuplicate = db.donations.some(
    (d) =>
      d.donor_id === donorId &&
      d.food_name.trim().toLowerCase() === payload.food_name.trim().toLowerCase() &&
      d.status === 'AVAILABLE' &&
      nowMs - new Date(d.created_at).getTime() < 15000
  );
  if (isDuplicate) {
    throw new Error('Duplicate donation detected. This food item was just submitted.');
  }

  const donor = db.donorProfiles.find((d) => d.user_id === donorId);
  const profile = db.profiles.find((p) => p.id === donorId);
  const nowIso = new Date().toISOString();

  const donation: Donation = {
    ...payload,
    id: `don-${Date.now()}`,
    donor_id: donorId,
    donor_name: donor?.business_name || profile?.full_name || 'Donor',
    status: 'AVAILABLE',
    created_at: nowIso,
    updated_at: nowIso,
  };

  db.donations.unshift(donation);
  db.donationHistory.unshift({
    id: `hist-${Date.now()}`,
    donation_id: donation.id,
    new_status: 'AVAILABLE',
    changed_by: donorId,
    note: 'Donation created',
    created_at: nowIso,
  });

  saveLocalState(db);
  return donation;
}

export async function updateDonation(
  donationId: string,
  donorId: string,
  updates: Partial<Donation>
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await updateDonationSupabase(donationId, updates);
    return;
  }

  const db = loadLocalEmptyOrPersisted();
  const idx = db.donations.findIndex((d) => d.id === donationId);
  if (idx === -1) throw new Error('Donation not found.');
  if (db.donations[idx].donor_id !== donorId) throw new Error('Unauthorized.');
  if (db.donations[idx].status !== 'AVAILABLE') {
    throw new Error('Only AVAILABLE donations can be edited.');
  }
  db.donations[idx] = { ...db.donations[idx], ...updates, updated_at: new Date().toISOString() };
  saveLocalState(db);
}

export async function cancelDonation(donationId: string, userId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await cancelDonationSupabase(donationId);
    return;
  }

  const db = loadLocalEmptyOrPersisted();
  const existing = db.donations.find((d) => d.id === donationId);
  if (!existing) throw new Error('Donation not found.');
  if (existing.donor_id !== userId) throw new Error('Unauthorized.');
  existing.status = 'CANCELLED';
  existing.updated_at = new Date().toISOString();
  saveLocalState(db);
}

export async function acceptDonationTransactional(
  donationId: string,
  ngoUserId: string
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await acceptDonationSupabase(donationId);
    return;
  }

  const db = loadLocalEmptyOrPersisted();
  const ngo = db.ngoProfiles.find((n) => n.user_id === ngoUserId);
  if (!ngo || ngo.verification_status !== 'VERIFIED') {
    throw new Error('Only verified NGOs can accept donations.');
  }
  const donation = db.donations.find((d) => d.id === donationId);
  if (!donation) throw new Error('Donation not found.');
  if (donation.status !== 'AVAILABLE') {
    throw new Error(`Donation is no longer available (${donation.status}).`);
  }
  if (new Date(donation.available_until).getTime() <= Date.now()) {
    donation.status = 'EXPIRED';
    saveLocalState(db);
    throw new Error('This donation has expired.');
  }

  donation.status = 'ACCEPTED';
  donation.accepted_ngo_id = ngoUserId;
  donation.accepted_ngo_name = ngo.organisation_name;
  donation.accepted_ngo_address = ngo.full_address;
  donation.accepted_ngo_lat = ngo.latitude;
  donation.accepted_ngo_lng = ngo.longitude;
  donation.updated_at = new Date().toISOString();

  db.donationHistory.unshift({
    id: `hist-${Date.now()}`,
    donation_id: donation.id,
    new_status: 'ACCEPTED',
    changed_by: ngoUserId,
    note: `Accepted by ${ngo.organisation_name}`,
    created_at: donation.updated_at,
  });
  db.notifications.unshift({
    id: `notif-${Date.now()}`,
    user_id: donation.donor_id,
    title: 'Donation Accepted by NGO',
    message: `${ngo.organisation_name} accepted "${donation.food_name}".`,
    type: 'SUCCESS',
    related_donation_id: donation.id,
    is_read: false,
    created_at: donation.updated_at,
  });
  saveLocalState(db);
}

export async function uploadNgoDocument(
  ngoUserId: string,
  docType: 'REGISTRATION_CERTIFICATE' | 'ID_PROOF' | 'ADDRESS_PROOF',
  file: File
): Promise<void> {
  const db = loadLocalEmptyOrPersisted();
  const ngo = db.ngoProfiles.find((n) => n.user_id === ngoUserId);
  if (isSupabaseConfigured && supabase) {
    if (!ngo) throw new Error('NGO profile not found.');
    await uploadNgoDocumentSupabase(ngoUserId, ngo.id, docType, file);
    return;
  }

  if (!ngo) throw new Error('NGO profile not found.');
  const doc = {
    id: `doc-${Date.now()}`,
    ngo_profile_id: ngo.id,
    document_type: docType,
    file_name: file.name,
    file_url: URL.createObjectURL(file),
    mime_type: file.type || 'application/pdf',
    file_size_bytes: file.size,
    uploaded_at: new Date().toISOString(),
  };
  ngo.documents = [...(ngo.documents || []).filter((d) => d.document_type !== docType), doc];
  saveLocalState(db);
}

export async function updateNgoRegistration(
  ngoUserId: string,
  updates: Partial<NgoProfile>
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await updateNgoRegistrationSupabase(ngoUserId, updates);
    return;
  }

  const db = loadLocalEmptyOrPersisted();
  const idx = db.ngoProfiles.findIndex((n) => n.user_id === ngoUserId);
  if (idx === -1) throw new Error('NGO profile not found.');
  db.ngoProfiles[idx] = { ...db.ngoProfiles[idx], ...updates };
  saveLocalState(db);
}

export async function acceptVolunteerTask(
  donation: Donation,
  volunteerUserId: string
): Promise<void> {
  const dist = calculateDistanceKm(
    donation.pickup_latitude,
    donation.pickup_longitude,
    donation.accepted_ngo_lat || 16.5193,
    donation.accepted_ngo_lng || 80.6305
  );
  const mins = estimateTravelMinutes(dist);

  if (isSupabaseConfigured && supabase) {
    await assignVolunteerTaskSupabase(donation.id, dist, mins);
    return;
  }

  const db = loadLocalEmptyOrPersisted();
  const existingActive = db.volunteerTasks.find(
    (t) => t.volunteer_id === volunteerUserId && !['DELIVERED', 'CANCELLED'].includes(t.status)
  );
  if (existingActive) {
    throw new Error('You already have an active delivery task. Complete or release it before accepting another.');
  }
  const don = db.donations.find((d) => d.id === donation.id);
  if (!don || don.status !== 'ACCEPTED' || !don.accepted_ngo_id) {
    throw new Error('Donation is not available for volunteer pickup.');
  }
  db.volunteerTasks.unshift({
    id: `task-${Date.now()}`,
    donation_id: don.id,
    volunteer_id: volunteerUserId,
    ngo_id: don.accepted_ngo_id,
    status: 'ASSIGNED',
    estimated_distance_km: dist,
    estimated_duration_min: mins,
    reward_points_earned: 0,
    assigned_at: new Date().toISOString(),
  });
  don.status = 'VOLUNTEER_ASSIGNED';
  saveLocalState(db);
}

export async function cancelVolunteerTask(
  taskId: string,
  volunteerUserId: string,
  reason = 'Volunteer unavailable'
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    // Release task back to ACCEPTED for safe reassignment
    await supabase
      .from('volunteer_tasks')
      .update({ status: 'CANCELLED' })
      .eq('id', taskId)
      .eq('volunteer_id', volunteerUserId);
    return;
  }

  const db = loadLocalEmptyOrPersisted();
  const task = db.volunteerTasks.find((t) => t.id === taskId && t.volunteer_id === volunteerUserId);
  if (!task) throw new Error('Task not found.');
  if (task.status === 'DELIVERED') throw new Error('Delivered tasks cannot be cancelled.');

  task.status = 'CANCELLED';
  const don = db.donations.find((d) => d.id === task.donation_id);
  if (don && don.status !== 'COMPLETED' && don.status !== 'CANCELLED') {
    don.status = 'ACCEPTED';
    don.updated_at = new Date().toISOString();
    db.donationHistory.unshift({
      id: `hist-${Date.now()}`,
      donation_id: don.id,
      new_status: 'ACCEPTED',
      changed_by: volunteerUserId,
      note: `Volunteer released task: ${reason}`,
      created_at: don.updated_at,
    });
  }
  saveLocalState(db);
}

export async function advanceVolunteerTaskStatus(
  taskId: string,
  donationId: string,
  volunteerUserId: string,
  nextStatus: 'EN_ROUTE_PICKUP' | 'PICKED_UP' | 'EN_ROUTE_DELIVERY'
): Promise<{ generatedOtp?: string }> {
  if (isSupabaseConfigured && supabase) {
    return await advanceVolunteerTaskSupabase(taskId, donationId, nextStatus);
  }

  const db = loadLocalEmptyOrPersisted();
  const task = db.volunteerTasks.find((t) => t.id === taskId && t.volunteer_id === volunteerUserId);
  if (!task) throw new Error('Task not found.');
  const don = db.donations.find((d) => d.id === donationId);
  if (!don) throw new Error('Donation not found.');

  task.status = nextStatus;
  let generatedOtp: string | undefined;
  if (nextStatus === 'EN_ROUTE_PICKUP') {
    don.status = 'PICKUP_IN_PROGRESS';
  } else if (nextStatus === 'PICKED_UP') {
    task.picked_up_at = new Date().toISOString();
    don.status = 'PICKED_UP';
    generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
    db.deliveryOtps.push({
      id: `otp-${Date.now()}`,
      donation_id: don.id,
      task_id: taskId,
      code: generatedOtp,
      expires_at: new Date(Date.now() + 30 * 60000).toISOString(),
      attempts: 0,
      max_attempts: 5,
      is_used: false,
      created_at: new Date().toISOString(),
    });
  }
  saveLocalState(db);
  return { generatedOtp };
}

export async function verifyDeliveryOtp(
  taskId: string,
  volunteerUserId: string,
  otpInput: string
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await verifyDeliveryOtpSupabase(taskId, otpInput);
    return;
  }

  const db = loadLocalEmptyOrPersisted();
  const task = db.volunteerTasks.find((t) => t.id === taskId && t.volunteer_id === volunteerUserId);
  if (!task) throw new Error('Task not found.');
  const otp = db.deliveryOtps.find((o) => o.task_id === taskId && !o.is_used);
  if (!otp) throw new Error('No active OTP found.');
  if (otp.code !== otpInput.trim()) {
    otp.attempts += 1;
    saveLocalState(db);
    throw new Error('Invalid OTP.');
  }
  otp.is_used = true;
  task.status = 'DELIVERED';
  task.delivered_at = new Date().toISOString();
  task.reward_points_earned = 50;

  const vol = db.volunteerProfiles.find((v) => v.user_id === volunteerUserId);
  if (vol) {
    vol.total_pickups += 1;
    vol.total_distance_km = Number((vol.total_distance_km + task.estimated_distance_km).toFixed(1));
    vol.reward_points += 50;
  }

  const don = db.donations.find((d) => d.id === task.donation_id);
  if (don) {
    don.status = 'COMPLETED';
    don.updated_at = task.delivered_at;
    const donor = db.donorProfiles.find((d) => d.user_id === don.donor_id);
    if (donor) {
      donor.total_donations += 1;
      donor.total_meals_shared += don.estimated_servings;
    }
    db.donationHistory.unshift({
      id: `hist-${Date.now()}`,
      donation_id: don.id,
      new_status: 'COMPLETED',
      changed_by: volunteerUserId,
      note: 'Delivery verified via OTP',
      created_at: task.delivered_at,
    });
  }
  saveLocalState(db);
}

export async function adminVerifyNgo(
  ngoProfileId: string,
  status: VerificationStatus,
  reason?: string
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await adminVerifyNgoSupabase(ngoProfileId, status, reason);
    return;
  }
  const db = loadLocalEmptyOrPersisted();
  const ngo = db.ngoProfiles.find((n) => n.id === ngoProfileId);
  if (!ngo) throw new Error('NGO not found.');
  ngo.verification_status = status;
  ngo.rejection_reason = status === 'REJECTED' ? reason : undefined;
  saveLocalState(db);
}

export async function adminToggleUserSuspension(
  targetUserId: string,
  currentlySuspended: boolean
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await adminToggleUserSuspensionSupabase(targetUserId, currentlySuspended);
    return;
  }
  const db = loadLocalEmptyOrPersisted();
  const user = db.profiles.find((p) => p.id === targetUserId);
  if (!user) throw new Error('User not found.');
  if (user.role === 'ADMIN') throw new Error('Administrator accounts cannot be suspended.');
  user.is_suspended = !currentlySuspended;
  saveLocalState(db);
}

export async function adminRemoveInvalidUser(targetUserId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error: rpcErr } = await supabase.rpc('admin_delete_user', {
      p_target_user_id: targetUserId,
    });
    if (!rpcErr) return;

    // Fallback to direct RLS delete only if RPC is missing, and verify rows were actually deleted
    const { data: deletedRows, error: delErr } = await supabase
      .from('profiles')
      .delete()
      .eq('id', targetUserId)
      .neq('role', 'ADMIN')
      .select('id');

    if (delErr) {
      throw new Error(
        `Unable to delete user (${delErr.message}). Please run 20261230_address_validation_and_cleanup.sql in Supabase SQL Editor.`
      );
    }
    if (!deletedRows || deletedRows.length === 0) {
      throw new Error(
        `Delete blocked by Supabase RLS (${rpcErr.message}). Please run 20261230_address_validation_and_cleanup.sql in Supabase SQL Editor.`
      );
    }
    return;
  }
  const db = loadLocalEmptyOrPersisted();
  const target = db.profiles.find((p) => p.id === targetUserId);
  if (!target) return;
  if (target.role === 'ADMIN') throw new Error('Administrator accounts cannot be removed.');
  db.profiles = db.profiles.filter((p) => p.id !== targetUserId);
  db.donorProfiles = db.donorProfiles.filter((d) => d.user_id !== targetUserId);
  db.ngoProfiles = db.ngoProfiles.filter((n) => n.user_id !== targetUserId);
  db.volunteerProfiles = db.volunteerProfiles.filter((v) => v.user_id !== targetUserId);
  saveLocalState(db);
}

export async function markNotificationRead(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await markNotificationReadSupabase(id);
    return;
  }
  const db = loadLocalEmptyOrPersisted();
  const n = db.notifications.find((item) => item.id === id);
  if (n) n.is_read = true;
  saveLocalState(db);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await markAllNotificationsReadSupabase(userId);
    return;
  }
  const db = loadLocalEmptyOrPersisted();
  db.notifications.forEach((n) => {
    if (n.user_id === userId) n.is_read = true;
  });
  saveLocalState(db);
}

export async function fileComplaint(
  reporterId: string,
  payload: { donation_id?: string; reason: string; description: string }
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await fileComplaintSupabase(reporterId, payload);
    return;
  }
  const db = loadLocalEmptyOrPersisted();
  const user = db.profiles.find((p) => p.id === reporterId);
  db.complaints.unshift({
    id: `comp-${Date.now()}`,
    reporter_id: reporterId,
    reporter_name: user?.full_name || 'User',
    donation_id: payload.donation_id,
    reason: payload.reason,
    description: payload.description,
    status: 'OPEN',
    created_at: new Date().toISOString(),
  });
  saveLocalState(db);
}

export async function adminUpdateComplaint(
  complaintId: string,
  status: ComplaintStatus,
  adminNotes: string
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await adminUpdateComplaintSupabase(complaintId, status, adminNotes);
    return;
  }
  const db = loadLocalEmptyOrPersisted();
  const c = db.complaints.find((item) => item.id === complaintId);
  if (c) {
    c.status = status;
    c.admin_notes = adminNotes;
    saveLocalState(db);
  }
}

export async function adminUpdatePlatformSettings(settings: PlatformSettings): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await adminUpdatePlatformSettingsSupabase(settings);
    return;
  }
  const db = loadLocalEmptyOrPersisted();
  db.platformSettings = settings;
  saveLocalState(db);
}

export async function updateLiveLocation(
  userId: string,
  role: UserRole,
  lat: number,
  lng: number
): Promise<void> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

  if (isSupabaseConfigured && supabase) {
    if (role === 'VOLUNTEER') {
      await supabase
        .from('volunteer_profiles')
        .update({ current_latitude: lat, current_longitude: lng })
        .eq('user_id', userId);
    } else if (role === 'DONOR') {
      await supabase
        .from('donor_profiles')
        .update({ latitude: lat, longitude: lng })
        .eq('user_id', userId);
    } else if (role === 'NGO') {
      await supabase
        .from('ngo_profiles')
        .update({ latitude: lat, longitude: lng })
        .eq('user_id', userId);
    }
    return;
  }

  const db = loadLocalEmptyOrPersisted();
  if (role === 'VOLUNTEER') {
    const v = db.volunteerProfiles.find((item) => item.user_id === userId);
    if (v) {
      v.current_latitude = lat;
      v.current_longitude = lng;
    }
  } else if (role === 'DONOR') {
    const d = db.donorProfiles.find((item) => item.user_id === userId);
    if (d) {
      d.latitude = lat;
      d.longitude = lng;
    }
  } else if (role === 'NGO') {
    const n = db.ngoProfiles.find((item) => item.user_id === userId);
    if (n) {
      n.latitude = lat;
      n.longitude = lng;
    }
  }
  saveLocalState(db);
}
