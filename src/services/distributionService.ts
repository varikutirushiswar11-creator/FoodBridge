import type {
  DistributionMatchScore,
  Donation,
  NgoProfile,
  VolunteerProfile,
} from '../types';
import { calculateDistanceKm } from '../utils/geo';

/**
 * Intelligent Distribution Matching Engine (Module 2)
 * Computes a transparent 0-100 match score based on:
 * - Distance (0-30)
 * - Food Expiry Urgency (0-25)
 * - Storage Compatibility (0-15)
 * - NGO Capacity & Beneficiary Fit (0-15)
 * - Volunteer & Transport Availability (0-15)
 */
export function scoreDonationForNgo(
  donation: Donation,
  ngo: NgoProfile | undefined,
  volunteers: VolunteerProfile[]
): DistributionMatchScore {
  const warnings: string[] = [];

  const ngoLat = ngo?.latitude ?? 12.9352;
  const ngoLng = ngo?.longitude ?? 77.6245;
  const distanceKm = calculateDistanceKm(
    ngoLat,
    ngoLng,
    donation.pickup_latitude,
    donation.pickup_longitude
  );

  // 1. Distance score (0 - 30)
  let distanceScore = 30;
  if (distanceKm > 25) {
    distanceScore = 5;
    warnings.push(`Long transit distance (${distanceKm} km)`);
  } else if (distanceKm > 10) {
    distanceScore = Math.round(25 - (distanceKm - 10));
  } else {
    distanceScore = Math.round(30 - distanceKm * 0.5);
  }

  // 2. Expiry urgency score (0 - 25)
  const minsRemaining = Math.round(
    (new Date(donation.available_until).getTime() - Date.now()) / 60000
  );
  let urgencyScore = 12;
  if (minsRemaining <= 0) {
    urgencyScore = 0;
    warnings.push('Donation expired');
  } else if (minsRemaining < 45) {
    urgencyScore = 10;
    warnings.push('Very tight pickup window (< 45 min)');
  } else if (minsRemaining <= 180) {
    urgencyScore = 25; // Urgent & safely reachable
  } else if (minsRemaining <= 360) {
    urgencyScore = 20;
  }

  // 3. Storage compatibility (0 - 15)
  const supported = ngo?.supported_storage_types ?? [
    'Hot / Freshly Cooked',
    'Room Temperature',
    'Refrigerated (2-8°C)',
  ];
  const isColdRequired =
    donation.storage_condition === 'Refrigerated (2-8°C)' ||
    donation.storage_condition === 'Frozen (-18°C)';
  let storageScore = supported.includes(donation.storage_condition) ? 15 : 5;
  if (!supported.includes(donation.storage_condition)) {
    warnings.push(`Requires ${donation.storage_condition} storage`);
  }

  // 4. NGO capacity & beneficiary fit (0 - 15)
  const dailyCap = ngo?.daily_meal_capacity ?? 100;
  const activeMeals = ngo?.current_active_meals ?? 0;
  const remainingCap = Math.max(0, dailyCap - activeMeals);
  let capacityScore = 15;
  if (remainingCap < donation.estimated_servings) {
    capacityScore = 5;
    warnings.push(`Exceeds remaining NGO capacity (${remainingCap} meals left)`);
  }

  // 5. Volunteer & transport availability (0 - 15)
  const availableVols = volunteers.filter((v) => v.is_available);
  const coldChainVols = availableVols.filter((v) => v.cold_chain_capable);
  let volunteerScore = 0;
  if (availableVols.length === 0) {
    volunteerScore = 4;
    warnings.push('No volunteers currently marked available');
  } else if (isColdRequired && coldChainVols.length === 0) {
    volunteerScore = 9;
    warnings.push('No cold-chain vehicle available; use insulated bags');
  } else {
    volunteerScore = 15;
  }

  const totalScore = Math.min(
    100,
    Math.max(0, distanceScore + urgencyScore + storageScore + capacityScore + volunteerScore)
  );

  const matchLabel: DistributionMatchScore['matchLabel'] =
    totalScore >= 80 ? 'High Match' : totalScore >= 55 ? 'Good Match' : 'Low Match';

  return {
    totalScore,
    distanceKm,
    matchLabel,
    breakdown: {
      distanceScore,
      urgencyScore,
      storageScore,
      capacityScore,
      volunteerScore,
    },
    warnings,
  };
}
