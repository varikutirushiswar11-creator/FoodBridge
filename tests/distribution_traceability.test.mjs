import test from 'node:test';
import assert from 'node:assert/strict';

function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function scoreDonationForNgo(donation, ngo, volunteers) {
  const warnings = [];
  const distanceKm = calculateDistanceKm(
    ngo.latitude,
    ngo.longitude,
    donation.pickup_latitude,
    donation.pickup_longitude
  );

  let distanceScore = distanceKm > 25 ? 5 : distanceKm > 10 ? Math.round(25 - (distanceKm - 10)) : Math.round(30 - distanceKm * 0.5);
  const minsRemaining = Math.round((new Date(donation.available_until).getTime() - Date.now()) / 60000);
  let urgencyScore = minsRemaining <= 0 ? 0 : minsRemaining < 45 ? 10 : minsRemaining <= 180 ? 25 : 20;
  const supported = ngo.supported_storage_types;
  let storageScore = supported.includes(donation.storage_condition) ? 15 : 5;
  if (!supported.includes(donation.storage_condition)) warnings.push('Storage mismatch');
  const remainingCap = Math.max(0, ngo.daily_meal_capacity - ngo.current_active_meals);
  let capacityScore = remainingCap < donation.estimated_servings ? 5 : 15;
  const availableVols = volunteers.filter((v) => v.is_available);
  let volunteerScore = availableVols.length === 0 ? 4 : 15;

  const totalScore = distanceScore + urgencyScore + storageScore + capacityScore + volunteerScore;
  return { totalScore, distanceKm, warnings };
}

test('Intelligent Distribution: prioritizes nearby urgent compatible donation over distant incompatible one', () => {
  const ngo = {
    latitude: 12.9352,
    longitude: 77.6245,
    daily_meal_capacity: 100,
    current_active_meals: 20,
    supported_storage_types: ['Hot / Freshly Cooked', 'Room Temperature'],
  };
  const volunteers = [{ is_available: true, cold_chain_capable: false }];

  const nearUrgent = {
    pickup_latitude: 12.94,
    pickup_longitude: 77.63,
    available_until: new Date(Date.now() + 120 * 60000).toISOString(),
    storage_condition: 'Hot / Freshly Cooked',
    estimated_servings: 30,
  };

  const farFrozen = {
    pickup_latitude: 13.25,
    pickup_longitude: 77.9,
    available_until: new Date(Date.now() + 400 * 60000).toISOString(),
    storage_condition: 'Frozen (-18°C)',
    estimated_servings: 120,
  };

  const nearScore = scoreDonationForNgo(nearUrgent, ngo, volunteers);
  const farScore = scoreDonationForNgo(farFrozen, ngo, volunteers);

  assert.ok(nearScore.totalScore > farScore.totalScore);
  assert.ok(nearScore.totalScore >= 80);
  assert.ok(farScore.warnings.includes('Storage mismatch'));
});

test('Food Safety & Traceability: REJECTED inspection cancels donation to prevent human consumption', () => {
  const donation = { id: 'd-1', status: 'ACCEPTED' };
  const logs = [];

  const recordEvent = (eventType, reason) => {
    logs.push({ donation_id: donation.id, event_type: eventType, rejection_reason: reason });
    if (eventType === 'REJECTED') {
      donation.status = 'CANCELLED';
    }
  };

  recordEvent('STORAGE_CHECK', null);
  assert.equal(donation.status, 'ACCEPTED');

  recordEvent('REJECTED', 'Spoiled odor detected during human inspection');
  assert.equal(donation.status, 'CANCELLED');
  assert.equal(logs.length, 2);
});
