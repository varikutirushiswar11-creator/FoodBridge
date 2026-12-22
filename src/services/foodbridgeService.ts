import type {
  ComplaintStatus,
  Donation,
  NgoProfile,
  PlatformSettings,
  Profile,
  UserRole,
  VerificationStatus,
  VolunteerTask,
} from '../types';
import { INITIAL_SEED_STATE, type LocalDbState } from './seedData';
import { calculateDistanceKm, estimateTravelMinutes } from '../utils/geo';

const STORAGE_KEY = 'foodbridge_db_v1';
const SESSION_KEY = 'foodbridge_session_user_id';

type Listener = () => void;
const listeners = new Set<Listener>();

function loadState(): LocalDbState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalDbState;
    }
  } catch {
    // ignore corrupted storage
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SEED_STATE));
  return structuredClone(INITIAL_SEED_STATE);
}

function saveState(state: LocalDbState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn());
}

export function subscribeDb(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetDemoDatabase(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SEED_STATE));
  listeners.forEach((fn) => fn());
}

export function getDbSnapshot(): LocalDbState {
  return loadState();
}

// ==========================================
// AUTHENTICATION HELPERS
// ==========================================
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

export function loginWithEmail(email: string): Profile {
  const db = loadState();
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

export function registerAccount(input: {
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
  const db = loadState();
  if (db.profiles.some((p) => p.email.toLowerCase() === input.email.trim().toLowerCase())) {
    throw new Error('An account with this email already exists.');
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
      address: input.address?.trim() || 'Bengaluru, India',
      latitude: 12.9716,
      longitude: 77.5946,
      total_donations: 0,
      total_meals_shared: 0,
    });
  } else if (input.role === 'NGO') {
    db.ngoProfiles.push({
      id: `ngo-${Date.now()}`,
      user_id: userId,
      organisation_name: input.organisationOrBusinessName?.trim() || input.full_name.trim(),
      organisation_type: input.organisationType || 'Trust',
      registration_number: input.registrationNumber?.trim() || `NGO-${Date.now().toString().slice(-6)}`,
      contact_person: input.full_name.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      full_address: input.address?.trim() || 'Bengaluru, India',
      latitude: 12.9452,
      longitude: 77.6145,
      verification_status: 'PENDING',
      documents: [],
    });
  } else if (input.role === 'VOLUNTEER') {
    db.volunteerProfiles.push({
      id: `vp-${Date.now()}`,
      user_id: userId,
      vehicle_type: input.vehicleType || 'Two-Wheeler',
      current_latitude: 12.9611,
      current_longitude: 77.6387,
      is_available: true,
      total_pickups: 0,
      total_distance_km: 0,
      reward_points: 0,
    });
  }

  saveState(db);
  setStoredSessionUserId(userId);
  return profile;
}

// ==========================================
// DONATION OPERATIONS
// ==========================================
export function createDonation(
  donorId: string,
  payload: Omit<
    Donation,
    'id' | 'donor_id' | 'donor_name' | 'status' | 'created_at' | 'updated_at'
  >
): Donation {
  const db = loadState();
  const donor = db.donorProfiles.find((d) => d.user_id === donorId);
  const profile = db.profiles.find((p) => p.id === donorId);
  const donorName = donor?.business_name || profile?.full_name || 'FoodBridge Donor';

  const nowIso = new Date().toISOString();
  const donation: Donation = {
    ...payload,
    id: `don-${Date.now()}`,
    donor_id: donorId,
    donor_name: donorName,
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
    note: 'Donation created by donor',
    created_at: nowIso,
  });

  // Notify verified NGOs
  db.ngoProfiles
    .filter((n) => n.verification_status === 'VERIFIED')
    .forEach((ngo) => {
      db.notifications.unshift({
        id: `notif-${Date.now()}-${ngo.user_id}`,
        user_id: ngo.user_id,
        title: 'New Surplus Food Available',
        message: `${donorName} posted ${donation.quantity_kg} kg of ${donation.food_name} (${donation.estimated_servings} servings).`,
        type: 'INFO',
        related_donation_id: donation.id,
        is_read: false,
        created_at: nowIso,
      });
    });

  saveState(db);
  return donation;
}

export function updateDonation(
  donationId: string,
  donorId: string,
  updates: Partial<Donation>
): Donation {
  const db = loadState();
  const idx = db.donations.findIndex((d) => d.id === donationId);
  if (idx === -1) throw new Error('Donation not found.');
  const existing = db.donations[idx];
  if (existing.donor_id !== donorId) throw new Error('Unauthorized to edit this donation.');
  if (existing.status !== 'AVAILABLE') {
    throw new Error('Only AVAILABLE donations can be edited.');
  }
  const updated: Donation = {
    ...existing,
    ...updates,
    updated_at: new Date().toISOString(),
  };
  db.donations[idx] = updated;
  saveState(db);
  return updated;
}

export function cancelDonation(donationId: string, userId: string): void {
  const db = loadState();
  const idx = db.donations.findIndex((d) => d.id === donationId);
  if (idx === -1) throw new Error('Donation not found.');
  const existing = db.donations[idx];
  if (existing.donor_id !== userId) {
    const caller = db.profiles.find((p) => p.id === userId);
    if (caller?.role !== 'ADMIN') throw new Error('Unauthorized.');
  }
  if (['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(existing.status)) {
    throw new Error('Cannot cancel a completed or already cancelled donation.');
  }
  const prev = existing.status;
  existing.status = 'CANCELLED';
  existing.updated_at = new Date().toISOString();

  db.donationHistory.unshift({
    id: `hist-${Date.now()}`,
    donation_id: donationId,
    previous_status: prev,
    new_status: 'CANCELLED',
    changed_by: userId,
    note: 'Donation cancelled',
    created_at: new Date().toISOString(),
  });

  if (existing.accepted_ngo_id) {
    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      user_id: existing.accepted_ngo_id,
      title: 'Donation Cancelled',
      message: `"${existing.food_name}" was cancelled.`,
      type: 'WARNING',
      related_donation_id: donationId,
      is_read: false,
      created_at: new Date().toISOString(),
    });
  }
  saveState(db);
}

// ==========================================
// NGO OPERATIONS
// ==========================================
export function acceptDonationTransactional(donationId: string, ngoUserId: string): Donation {
  const db = loadState();
  const ngo = db.ngoProfiles.find((n) => n.user_id === ngoUserId);
  if (!ngo) throw new Error('NGO profile not found.');
  if (ngo.verification_status !== 'VERIFIED') {
    throw new Error('Only verified NGOs can accept donations. Your verification is ' + ngo.verification_status);
  }

  const idx = db.donations.findIndex((d) => d.id === donationId);
  if (idx === -1) throw new Error('Donation not found.');
  const donation = db.donations[idx];

  if (donation.status !== 'AVAILABLE') {
    throw new Error(`This donation has already been ${donation.status.toLowerCase()}.`);
  }
  if (new Date(donation.available_until).getTime() <= Date.now()) {
    donation.status = 'EXPIRED';
    saveState(db);
    throw new Error('This donation has expired and cannot be accepted.');
  }

  const nowIso = new Date().toISOString();
  donation.status = 'ACCEPTED';
  donation.accepted_ngo_id = ngoUserId;
  donation.accepted_ngo_name = ngo.organisation_name;
  donation.accepted_ngo_address = ngo.full_address;
  donation.accepted_ngo_lat = ngo.latitude;
  donation.accepted_ngo_lng = ngo.longitude;
  donation.updated_at = nowIso;

  db.donationHistory.unshift({
    id: `hist-${Date.now()}`,
    donation_id: donationId,
    previous_status: 'AVAILABLE',
    new_status: 'ACCEPTED',
    changed_by: ngoUserId,
    note: `Accepted by ${ngo.organisation_name}`,
    created_at: nowIso,
  });

  db.notifications.unshift({
    id: `notif-${Date.now()}-donor`,
    user_id: donation.donor_id,
    title: 'Donation Accepted!',
    message: `${ngo.organisation_name} accepted "${donation.food_name}". Waiting for volunteer pickup.`,
    type: 'SUCCESS',
    related_donation_id: donationId,
    is_read: false,
    created_at: nowIso,
  });

  // Notify volunteers
  db.volunteerProfiles.forEach((v) => {
    db.notifications.unshift({
      id: `notif-${Date.now()}-${v.user_id}`,
      user_id: v.user_id,
      title: 'New Pickup Task Available',
      message: `Pick up ${donation.food_name} from ${donation.donor_name} for ${ngo.organisation_name}.`,
      type: 'INFO',
      related_donation_id: donationId,
      is_read: false,
      created_at: nowIso,
    });
  });

  saveState(db);
  return donation;
}

export function uploadNgoDocument(
  ngoUserId: string,
  docType: 'REGISTRATION_CERTIFICATE' | 'ID_PROOF' | 'ADDRESS_PROOF',
  file: File
): NgoProfile {
  const db = loadState();
  const ngo = db.ngoProfiles.find((n) => n.user_id === ngoUserId);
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
  if (ngo.verification_status === 'REJECTED') {
    ngo.verification_status = 'PENDING';
    ngo.rejection_reason = undefined;
  }
  saveState(db);
  return ngo;
}

export function updateNgoRegistration(
  ngoUserId: string,
  updates: Partial<NgoProfile>
): NgoProfile {
  const db = loadState();
  const idx = db.ngoProfiles.findIndex((n) => n.user_id === ngoUserId);
  if (idx === -1) throw new Error('NGO profile not found.');
  db.ngoProfiles[idx] = { ...db.ngoProfiles[idx], ...updates };
  saveState(db);
  return db.ngoProfiles[idx];
}

// ==========================================
// VOLUNTEER & OTP OPERATIONS
// ==========================================
export function acceptVolunteerTask(donationId: string, volunteerUserId: string): VolunteerTask {
  const db = loadState();
  const donation = db.donations.find((d) => d.id === donationId);
  if (!donation || donation.status !== 'ACCEPTED' || !donation.accepted_ngo_id) {
    throw new Error('This donation is no longer available for volunteer pickup.');
  }

  const distance = calculateDistanceKm(
    donation.pickup_latitude,
    donation.pickup_longitude,
    donation.accepted_ngo_lat || 12.9352,
    donation.accepted_ngo_lng || 77.6245
  );
  const duration = estimateTravelMinutes(distance);
  const nowIso = new Date().toISOString();

  const task: VolunteerTask = {
    id: `task-${Date.now()}`,
    donation_id: donationId,
    volunteer_id: volunteerUserId,
    ngo_id: donation.accepted_ngo_id,
    status: 'ASSIGNED',
    estimated_distance_km: distance,
    estimated_duration_min: duration,
    reward_points_earned: 0,
    assigned_at: nowIso,
  };

  db.volunteerTasks.unshift(task);
  donation.status = 'VOLUNTEER_ASSIGNED';
  donation.updated_at = nowIso;

  db.donationHistory.unshift({
    id: `hist-${Date.now()}`,
    donation_id: donationId,
    previous_status: 'ACCEPTED',
    new_status: 'VOLUNTEER_ASSIGNED',
    changed_by: volunteerUserId,
    note: 'Volunteer assigned to pickup',
    created_at: nowIso,
  });

  db.notifications.unshift(
    {
      id: `notif-${Date.now()}-d`,
      user_id: donation.donor_id,
      title: 'Volunteer Assigned',
      message: `A volunteer is heading to pick up "${donation.food_name}".`,
      type: 'INFO',
      related_donation_id: donationId,
      is_read: false,
      created_at: nowIso,
    },
    {
      id: `notif-${Date.now()}-n`,
      user_id: donation.accepted_ngo_id,
      title: 'Volunteer Assigned',
      message: `A volunteer accepted delivery of "${donation.food_name}".`,
      type: 'INFO',
      related_donation_id: donationId,
      is_read: false,
      created_at: nowIso,
    }
  );

  saveState(db);
  return task;
}

export function advanceVolunteerTaskStatus(
  taskId: string,
  volunteerUserId: string,
  nextStatus: 'EN_ROUTE_PICKUP' | 'PICKED_UP' | 'EN_ROUTE_DELIVERY'
): { task: VolunteerTask; generatedOtp?: string } {
  const db = loadState();
  const task = db.volunteerTasks.find((t) => t.id === taskId);
  if (!task || task.volunteer_id !== volunteerUserId) {
    throw new Error('Task not found or unauthorized.');
  }
  const donation = db.donations.find((d) => d.id === task.donation_id);
  if (!donation) throw new Error('Associated donation not found.');

  const nowIso = new Date().toISOString();
  const prevDonationStatus = donation.status;
  task.status = nextStatus;

  let generatedOtp: string | undefined;

  if (nextStatus === 'EN_ROUTE_PICKUP') {
    donation.status = 'PICKUP_IN_PROGRESS';
  } else if (nextStatus === 'PICKED_UP') {
    task.picked_up_at = nowIso;
    donation.status = 'PICKED_UP';

    // Generate secure 6-digit OTP for NGO
    db.deliveryOtps.forEach((o) => {
      if (o.task_id === taskId) o.is_used = true;
    });
    const code = String(Math.floor(100000 + Math.random() * 900000));
    generatedOtp = code;
    db.deliveryOtps.push({
      id: `otp-${Date.now()}`,
      donation_id: donation.id,
      task_id: taskId,
      code,
      expires_at: new Date(Date.now() + db.platformSettings.otp_expiry_minutes * 60000).toISOString(),
      attempts: 0,
      max_attempts: 5,
      is_used: false,
      created_at: nowIso,
    });

    db.notifications.unshift({
      id: `notif-${Date.now()}-otp`,
      user_id: task.ngo_id,
      title: 'Food Picked Up — Delivery OTP Ready',
      message: `Volunteer picked up "${donation.food_name}". Share OTP ${code} upon arrival to confirm delivery.`,
      type: 'INFO',
      related_donation_id: donation.id,
      is_read: false,
      created_at: nowIso,
    });
  } else if (nextStatus === 'EN_ROUTE_DELIVERY') {
    donation.status = 'PICKED_UP';
  }

  donation.updated_at = nowIso;
  db.donationHistory.unshift({
    id: `hist-${Date.now()}`,
    donation_id: donation.id,
    previous_status: prevDonationStatus,
    new_status: donation.status,
    changed_by: volunteerUserId,
    note: `Volunteer updated status to ${nextStatus}`,
    created_at: nowIso,
  });

  saveState(db);
  return { task, generatedOtp };
}

export function verifyDeliveryOtp(taskId: string, volunteerUserId: string, otpInput: string): void {
  const db = loadState();
  const task = db.volunteerTasks.find((t) => t.id === taskId);
  if (!task || task.volunteer_id !== volunteerUserId) {
    throw new Error('Unauthorized or task not found.');
  }

  const otpRec = db.deliveryOtps.find((o) => o.task_id === taskId && !o.is_used);
  if (!otpRec) {
    throw new Error('No active OTP found. Confirm pickup first or ask NGO to regenerate OTP.');
  }
  if (otpRec.attempts >= otpRec.max_attempts) {
    throw new Error('Maximum OTP verification attempts exceeded.');
  }
  if (new Date(otpRec.expires_at).getTime() < Date.now()) {
    throw new Error('This OTP has expired.');
  }

  if (otpRec.code !== otpInput.trim()) {
    otpRec.attempts += 1;
    saveState(db);
    throw new Error(`Invalid OTP. ${otpRec.max_attempts - otpRec.attempts} attempts remaining.`);
  }

  const nowIso = new Date().toISOString();
  otpRec.is_used = true;
  task.status = 'DELIVERED';
  task.delivered_at = nowIso;
  task.reward_points_earned = db.platformSettings.volunteer_reward_points_per_delivery;

  const donation = db.donations.find((d) => d.id === task.donation_id);
  if (donation) {
    const prev = donation.status;
    donation.status = 'COMPLETED';
    donation.updated_at = nowIso;

    db.donationHistory.unshift({
      id: `hist-${Date.now()}`,
      donation_id: donation.id,
      previous_status: prev,
      new_status: 'COMPLETED',
      changed_by: volunteerUserId,
      note: 'Delivery confirmed via OTP',
      created_at: nowIso,
    });

    const donorProfile = db.donorProfiles.find((dp) => dp.user_id === donation.donor_id);
    if (donorProfile) {
      donorProfile.total_donations += 1;
      donorProfile.total_meals_shared += donation.estimated_servings;
    }

    db.notifications.unshift(
      {
        id: `notif-${Date.now()}-d`,
        user_id: donation.donor_id,
        title: 'Donation Delivered!',
        message: `"${donation.food_name}" (${donation.estimated_servings} meals) was safely delivered.`,
        type: 'SUCCESS',
        related_donation_id: donation.id,
        is_read: false,
        created_at: nowIso,
      },
      {
        id: `notif-${Date.now()}-n`,
        user_id: task.ngo_id,
        title: 'Delivery Completed',
        message: `OTP verified for "${donation.food_name}". Thank you for redistributing surplus food!`,
        type: 'SUCCESS',
        related_donation_id: donation.id,
        is_read: false,
        created_at: nowIso,
      }
    );
  }

  const volProfile = db.volunteerProfiles.find((vp) => vp.user_id === volunteerUserId);
  if (volProfile) {
    volProfile.total_pickups += 1;
    volProfile.total_distance_km = Math.round((volProfile.total_distance_km + task.estimated_distance_km) * 10) / 10;
    volProfile.reward_points += task.reward_points_earned;
  }

  saveState(db);
}

// ==========================================
// ADMIN & SHARED OPERATIONS
// ==========================================
export function adminVerifyNgo(
  ngoProfileId: string,
  adminUserId: string,
  status: VerificationStatus,
  reason?: string
): void {
  const db = loadState();
  const ngo = db.ngoProfiles.find((n) => n.id === ngoProfileId);
  if (!ngo) throw new Error('NGO profile not found.');

  ngo.verification_status = status;
  ngo.rejection_reason = status === 'REJECTED' ? reason || 'Documents could not be verified.' : undefined;
  ngo.verified_at = status === 'VERIFIED' ? new Date().toISOString() : undefined;

  db.notifications.unshift({
    id: `notif-${Date.now()}`,
    user_id: ngo.user_id,
    title: status === 'VERIFIED' ? 'NGO Verification Approved!' : 'NGO Verification Rejected',
    message:
      status === 'VERIFIED'
        ? 'Your NGO is now verified and can accept nearby food donations.'
        : `Verification rejected: ${ngo.rejection_reason}`,
    type: status === 'VERIFIED' ? 'SUCCESS' : 'WARNING',
    is_read: false,
    created_at: new Date().toISOString(),
  });

  void adminUserId;
  saveState(db);
}

export function adminToggleUserSuspension(targetUserId: string): void {
  const db = loadState();
  const user = db.profiles.find((p) => p.id === targetUserId);
  if (!user) throw new Error('User not found.');
  if (user.role === 'ADMIN') throw new Error('Cannot suspend an Admin account.');
  user.is_suspended = !user.is_suspended;
  saveState(db);
}

export function markNotificationRead(notificationId: string): void {
  const db = loadState();
  const n = db.notifications.find((item) => item.id === notificationId);
  if (n) {
    n.is_read = true;
    saveState(db);
  }
}

export function markAllNotificationsRead(userId: string): void {
  const db = loadState();
  db.notifications.forEach((n) => {
    if (n.user_id === userId) n.is_read = true;
  });
  saveState(db);
}

export function fileComplaint(
  reporterId: string,
  payload: { donation_id?: string; reason: string; description: string }
): void {
  const db = loadState();
  const user = db.profiles.find((p) => p.id === reporterId);
  const donation = db.donations.find((d) => d.id === payload.donation_id);

  db.complaints.unshift({
    id: `comp-${Date.now()}`,
    reporter_id: reporterId,
    reporter_name: user?.full_name || 'User',
    donation_id: payload.donation_id,
    food_name: donation?.food_name,
    reason: payload.reason,
    description: payload.description,
    status: 'OPEN',
    created_at: new Date().toISOString(),
  });
  saveState(db);
}

export function adminUpdateComplaint(complaintId: string, status: ComplaintStatus, adminNotes: string): void {
  const db = loadState();
  const c = db.complaints.find((item) => item.id === complaintId);
  if (!c) throw new Error('Complaint not found.');
  c.status = status;
  c.admin_notes = adminNotes;
  saveState(db);
}

export function adminUpdatePlatformSettings(settings: PlatformSettings): void {
  const db = loadState();
  db.platformSettings = settings;
  saveState(db);
}
