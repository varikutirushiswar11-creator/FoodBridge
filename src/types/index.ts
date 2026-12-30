export type UserRole = 'DONOR' | 'NGO' | 'VOLUNTEER' | 'ADMIN';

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

export type FoodCategory =
  | 'Rice'
  | 'Biryani'
  | 'Curries'
  | 'Vegetables'
  | 'Fruits'
  | 'Bakery'
  | 'Snacks'
  | 'Packaged Food'
  | 'Cooked Meals'
  | 'Other';

export type StorageCondition =
  | 'Hot / Freshly Cooked'
  | 'Room Temperature'
  | 'Refrigerated (2-8°C)'
  | 'Frozen (-18°C)';

export type TaskStatus =
  | 'ASSIGNED'
  | 'EN_ROUTE_PICKUP'
  | 'PICKED_UP'
  | 'EN_ROUTE_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type ComplaintStatus = 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'DISMISSED';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  avatar_url?: string;
  is_active: boolean;
  is_suspended: boolean;
  created_at: string;
}

export interface DonorProfile {
  id: string;
  user_id: string;
  business_name: string;
  business_type: string;
  address: string;
  latitude: number;
  longitude: number;
  fssai_license?: string;
  total_donations: number;
  total_meals_shared: number;
}

export interface NgoDocument {
  id: string;
  ngo_profile_id: string;
  document_type: 'REGISTRATION_CERTIFICATE' | 'ID_PROOF' | 'ADDRESS_PROOF';
  file_name: string;
  file_url: string;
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
  latitude: number;
  longitude: number;
  verification_status: VerificationStatus;
  rejection_reason?: string;
  verified_at?: string;
  daily_meal_capacity?: number;
  current_active_meals?: number;
  beneficiary_count?: number;
  supported_storage_types?: StorageCondition[];
  documents?: NgoDocument[];
}

export interface VolunteerProfile {
  id: string;
  user_id: string;
  vehicle_type: string;
  vehicle_number?: string;
  address?: string;
  service_area?: string;
  current_latitude?: number;
  current_longitude?: number;
  is_available: boolean;
  cold_chain_capable?: boolean;
  max_capacity_kg?: number;
  total_pickups: number;
  total_distance_km: number;
  reward_points: number;
}

export interface Donation {
  id: string;
  donor_id: string;
  donor_name: string;
  accepted_ngo_id?: string;
  accepted_ngo_name?: string;
  accepted_ngo_address?: string;
  accepted_ngo_lat?: number;
  accepted_ngo_lng?: number;
  food_name: string;
  food_category: FoodCategory;
  quantity_kg: number;
  estimated_servings: number;
  prepared_at: string;
  available_until: string;
  storage_condition: StorageCondition;
  pickup_address: string;
  pickup_latitude: number;
  pickup_longitude: number;
  special_instructions?: string;
  contact_phone: string;
  image_url: string;
  status: DonationStatus;
  ai_classification?: AiClassificationStage;
  ai_suggested_category?: FoodCategory | null;
  ai_suggested_name?: string | null;
  ai_confidence?: number | null;
  ai_image_quality?: AiImageQuality;
  ai_visible_observations?: string[];
  safety_acknowledged: boolean;
  created_at: string;
  updated_at: string;
}

export interface VolunteerTask {
  id: string;
  donation_id: string;
  volunteer_id: string;
  ngo_id: string;
  status: TaskStatus;
  estimated_distance_km: number;
  estimated_duration_min: number;
  reward_points_earned: number;
  assigned_at: string;
  picked_up_at?: string;
  delivered_at?: string;
  cancelled_at?: string;
  cancellation_reason?: string;
}

export interface DeliveryOtp {
  id: string;
  donation_id: string;
  task_id: string;
  code: string;
  expires_at: string;
  attempts: number;
  max_attempts: number;
  is_used: boolean;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  related_donation_id?: string;
  is_read: boolean;
  created_at: string;
}

export interface DonationHistoryEntry {
  id: string;
  donation_id: string;
  previous_status?: DonationStatus;
  new_status: DonationStatus;
  changed_by?: string;
  note?: string;
  created_at: string;
}

export interface Complaint {
  id: string;
  reporter_id: string;
  reporter_name: string;
  donation_id?: string;
  food_name?: string;
  reason: string;
  description: string;
  status: ComplaintStatus;
  admin_notes?: string;
  created_at: string;
}

export interface PlatformSettings {
  food_categories: FoodCategory[];
  otp_expiry_minutes: number;
  volunteer_reward_points_per_delivery: number;
  notifications_enabled: {
    email: boolean;
    realtime: boolean;
    expiry_warning_minutes: number;
  };
}

export type AiClassificationStage =
  | 'FOOD_DETECTED'
  | 'NON_FOOD_IMAGE'
  | 'UNCLEAR_IMAGE'
  | 'LOW_QUALITY_IMAGE';

export type AiImageQuality = 'GOOD' | 'UNCLEAR' | 'LOW_QUALITY';

export interface AiClassificationResult {
  is_food: boolean;
  classification: AiClassificationStage;
  food_name: string | null;
  food_category: FoodCategory | null;
  recognition_confidence: number | null;
  visible_observations: string[];
  image_quality: AiImageQuality;
  requires_manual_review: boolean;
  message: string;
  source?: 'python-api' | 'edge-function' | 'pwa-ai' | 'pwa-ai-trained';
}

export type TraceabilityEventType =
  | 'PREPARED'
  | 'STORAGE_CHECK'
  | 'HUMAN_INSPECTION'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'REJECTED';

export interface FoodTraceabilityLog {
  id: string;
  donation_id: string;
  actor_id?: string;
  event_type: TraceabilityEventType;
  temperature_celsius?: number | null;
  sensor_source: 'MANUAL' | 'IOT_SENSOR';
  inspection_passed?: boolean | null;
  rejection_reason?: string | null;
  notes?: string | null;
  recorded_at: string;
}

export interface DistributionMatchScore {
  totalScore: number;
  distanceKm: number;
  matchLabel: 'High Match' | 'Good Match' | 'Low Match';
  breakdown: {
    distanceScore: number;
    urgencyScore: number;
    storageScore: number;
    capacityScore: number;
    volunteerScore: number;
  };
  warnings: string[];
}

export interface DatabaseState {
  profiles: Profile[];
  donorProfiles: DonorProfile[];
  ngoProfiles: NgoProfile[];
  volunteerProfiles: VolunteerProfile[];
  donations: Donation[];
  volunteerTasks: VolunteerTask[];
  deliveryOtps: DeliveryOtp[];
  notifications: AppNotification[];
  donationHistory: DonationHistoryEntry[];
  traceabilityLogs: FoodTraceabilityLog[];
  complaints: Complaint[];
  platformSettings: PlatformSettings;
}
