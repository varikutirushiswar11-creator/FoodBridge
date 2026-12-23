export type UserRole = 'DONOR' | 'NGO' | 'VOLUNTEER' | 'ADMIN';

export type AdminStaffRole =
  | 'SUPER_ADMIN'
  | 'OPERATIONS_MANAGER'
  | 'VERIFICATION_OFFICER'
  | 'SUPPORT_OFFICER'
  | 'ANALYTICS_OFFICER';

export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export type DonationStatus =
  | 'AVAILABLE'
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'VOLUNTEER_ASSIGNED'
  | 'PICKUP_IN_PROGRESS'
  | 'PICKED_UP'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export type ComplaintStatus =
  | 'OPEN'
  | 'UNDER_REVIEW'
  | 'INVESTIGATING'
  | 'RESOLVED'
  | 'REJECTED';

export type NotificationPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  is_suspended: boolean;
  created_at: string;
}

export interface AdminProfile {
  id: string;
  user_id: string;
  staff_role: AdminStaffRole;
  department: string;
  is_active: boolean;
  created_at: string;
}

export interface AdminPermissions {
  id?: string;
  admin_user_id: string;
  can_verify_ngos: boolean;
  can_suspend_users: boolean;
  can_intervene_donations: boolean;
  can_resolve_complaints: boolean;
  can_manage_staff: boolean;
  can_export_reports: boolean;
  can_view_precise_locations: boolean;
}

export type PermissionKey = keyof Omit<AdminPermissions, 'id' | 'admin_user_id'>;

export interface DonorProfile {
  id: string;
  user_id: string;
  business_name: string;
  business_type: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  total_donations: number;
  total_meals_shared: number;
}

export interface NgoDocument {
  id: string;
  ngo_profile_id: string;
  document_type: 'REGISTRATION_CERTIFICATE' | 'ID_PROOF' | 'ADDRESS_PROOF';
  file_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  uploaded_at: string;
}

export interface NgoProfile {
  id: string;
  user_id: string;
  organisation_name: string;
  organisation_type: string;
  registration_number: string;
  contact_person: string;
  phone: string;
  email: string;
  full_address: string;
  latitude: number | null;
  longitude: number | null;
  verification_status: VerificationStatus;
  rejection_reason?: string | null;
  verified_at?: string | null;
  daily_meal_capacity?: number;
  documents?: NgoDocument[];
}

export interface VolunteerProfile {
  id: string;
  user_id: string;
  vehicle_type: string;
  vehicle_number?: string | null;
  current_latitude?: number | null;
  current_longitude?: number | null;
  is_available: boolean;
  tracking_consent?: boolean;
  total_pickups: number;
  total_distance_km: number;
  reward_points: number;
}

export interface Donation {
  id: string;
  donor_id: string;
  donor_name?: string;
  accepted_ngo_id?: string | null;
  accepted_ngo_name?: string;
  accepted_ngo_address?: string;
  accepted_ngo_lat?: number | null;
  accepted_ngo_lng?: number | null;
  food_name: string;
  food_category: string;
  quantity_kg: number;
  estimated_servings: number;
  prepared_at: string;
  available_until: string;
  storage_condition: string;
  pickup_address: string;
  pickup_latitude: number;
  pickup_longitude: number;
  status: DonationStatus;
  ai_classification?: string | null;
  ai_suggested_category?: string | null;
  ai_suggested_name?: string | null;
  ai_image_quality?: string | null;
  created_at: string;
  updated_at: string;
}

export interface VolunteerTask {
  id: string;
  donation_id: string;
  volunteer_id: string;
  volunteer_name?: string;
  ngo_id: string;
  status: string;
  estimated_distance_km: number | null;
  estimated_duration_min: number | null;
  assigned_at: string;
  picked_up_at?: string | null;
  delivered_at?: string | null;
}

export interface Complaint {
  id: string;
  reporter_id: string;
  reporter_name?: string;
  donation_id?: string | null;
  category: string;
  priority: NotificationPriority;
  reason: string;
  description: string;
  status: ComplaintStatus;
  assigned_to?: string | null;
  escalation_level: number;
  admin_notes?: string | null;
  created_at: string;
}

export interface AdminAuditLog {
  id: string;
  admin_id: string;
  admin_email: string;
  action: string;
  target_table: string;
  target_id: string;
  previous_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  reason?: string | null;
  created_at: string;
}

export interface AdminNotification {
  id: string;
  title: string;
  message: string;
  priority: NotificationPriority;
  category: string;
  related_entity_id?: string | null;
  is_resolved: boolean;
  resolved_by?: string | null;
  resolved_at?: string | null;
  created_at: string;
}

export interface SystemIncident {
  id: string;
  service_name: string;
  severity: NotificationPriority;
  error_message: string;
  is_resolved: boolean;
  created_at: string;
}

export interface CommandCenterState {
  profiles: Profile[];
  adminProfiles: AdminProfile[];
  adminPermissions: AdminPermissions[];
  donorProfiles: DonorProfile[];
  ngoProfiles: NgoProfile[];
  volunteerProfiles: VolunteerProfile[];
  donations: Donation[];
  volunteerTasks: VolunteerTask[];
  complaints: Complaint[];
  auditLogs: AdminAuditLog[];
  adminNotifications: AdminNotification[];
  systemIncidents: SystemIncident[];
  platformSettings: { key: string; value: unknown; description?: string }[];
}
