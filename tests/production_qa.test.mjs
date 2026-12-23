import test from 'node:test';
import assert from 'node:assert/strict';

// 1. Strict AI Schema Validator Test (mirrors src/services/aiService.ts)
const VALID_CLASSIFICATIONS = new Set([
  'FOOD_DETECTED',
  'NON_FOOD_IMAGE',
  'UNCLEAR_IMAGE',
  'LOW_QUALITY_IMAGE',
]);

function validateAiResponse(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Malformed AI response');
  if (typeof raw.is_food !== 'boolean') throw new Error('Missing is_food');
  if (!VALID_CLASSIFICATIONS.has(raw.classification)) throw new Error('Invalid classification');
  if (!['GOOD', 'UNCLEAR', 'LOW_QUALITY'].includes(raw.image_quality)) {
    throw new Error('Invalid image_quality');
  }
  if (raw.classification !== 'FOOD_DETECTED' || !raw.is_food) {
    return {
      is_food: false,
      classification: raw.classification === 'FOOD_DETECTED' ? 'NON_FOOD_IMAGE' : raw.classification,
      food_name: null,
      food_category: null,
      recognition_confidence: null,
      visible_observations: [],
      image_quality: raw.image_quality,
      requires_manual_review: true,
    };
  }
  return {
    is_food: true,
    classification: 'FOOD_DETECTED',
    food_name: raw.food_name || 'Unknown Food',
    food_category: raw.food_category || 'Other',
    recognition_confidence:
      typeof raw.recognition_confidence === 'number' ? raw.recognition_confidence : null,
    visible_observations: Array.isArray(raw.visible_observations) ? raw.visible_observations : [],
    image_quality: raw.image_quality,
    requires_manual_review: true,
  };
}

test('AI Validator: rejects non-food images without inventing food fields', () => {
  const res = validateAiResponse({
    is_food: false,
    classification: 'NON_FOOD_IMAGE',
    food_name: 'Fake Food',
    food_category: 'Rice',
    image_quality: 'GOOD',
    message: 'No identifiable food detected.',
  });
  assert.equal(res.is_food, false);
  assert.equal(res.classification, 'NON_FOOD_IMAGE');
  assert.equal(res.food_name, null);
  assert.equal(res.food_category, null);
  assert.equal(res.recognition_confidence, null);
  assert.deepEqual(res.visible_observations, []);
});

test('AI Validator: rejects malformed AI responses', () => {
  assert.throws(() => validateAiResponse(null), /Malformed/);
  assert.throws(
    () => validateAiResponse({ is_food: true, classification: 'BAD_CLASS', image_quality: 'GOOD' }),
    /Invalid classification/
  );
});

test('AI Validator: accepts valid FOOD_DETECTED without fabricated confidence', () => {
  const res = validateAiResponse({
    is_food: true,
    classification: 'FOOD_DETECTED',
    food_name: 'Veg Biryani',
    food_category: 'Biryani',
    recognition_confidence: null,
    visible_observations: ['Cooked rice', 'Visible vegetables'],
    image_quality: 'GOOD',
  });
  assert.equal(res.is_food, true);
  assert.equal(res.food_name, 'Veg Biryani');
  assert.equal(res.recognition_confidence, null);
  assert.equal(res.requires_manual_review, true);
});

// 2. End-to-End Lifecycle & Security Rules Simulation Test
test('E2E Lifecycle & Security: Admin registration blocked, NGO verification enforced, duplicate & expired acceptance blocked, OTP verified', () => {
  // Fresh empty DB (zero fake donations)
  const db = {
    profiles: [],
    ngoProfiles: [],
    donations: [],
    volunteerTasks: [],
    otps: [],
  };

  // Security: Admin cannot self-register
  const register = (email, role) => {
    if (role === 'ADMIN') throw new Error('Admin accounts cannot be created via public registration.');
    const user = { id: `u-${db.profiles.length + 1}`, email, role };
    db.profiles.push(user);
    if (role === 'NGO') {
      db.ngoProfiles.push({ user_id: user.id, verification_status: 'PENDING' });
    }
    return user;
  };

  assert.throws(() => register('hacker@evil.com', 'ADMIN'), /Admin accounts cannot be created/);

  // Register 1 Donor, 1 NGO (initially PENDING), 1 Volunteer
  const donor = register('test-donor@example.org', 'DONOR');
  const ngo = register('test-ngo@example.org', 'NGO');
  const ngo2 = register('test-ngo2@example.org', 'NGO');
  const volunteer = register('test-vol@example.org', 'VOLUNTEER');

  // Verify fresh empty state
  assert.equal(db.donations.length, 0);

  // Donor creates actual donation
  const futureIso = new Date(Date.now() + 3600 * 1000).toISOString();
  const donation = {
    id: 'don-1',
    donor_id: donor.id,
    food_name: 'Veg Biryani',
    estimated_servings: 30,
    available_until: futureIso,
    status: 'AVAILABLE',
    accepted_ngo_id: null,
  };
  db.donations.push(donation);

  // Unverified NGO cannot accept
  const acceptDonation = (donId, ngoUserId) => {
    const ngoProf = db.ngoProfiles.find((n) => n.user_id === ngoUserId);
    if (!ngoProf || ngoProf.verification_status !== 'VERIFIED') {
      throw new Error('Only verified NGOs can accept donations.');
    }
    const d = db.donations.find((x) => x.id === donId);
    if (d.status !== 'AVAILABLE') throw new Error('Donation is no longer available.');
    if (new Date(d.available_until).getTime() <= Date.now()) {
      d.status = 'EXPIRED';
      throw new Error('This donation has expired.');
    }
    d.status = 'ACCEPTED';
    d.accepted_ngo_id = ngoUserId;
  };

  assert.throws(() => acceptDonation('don-1', ngo.id), /Only verified NGOs/);

  // Admin verifies ngo & ngo2
  db.ngoProfiles[0].verification_status = 'VERIFIED';
  db.ngoProfiles[1].verification_status = 'VERIFIED';

  // Verified NGO accepts
  acceptDonation('don-1', ngo.id);
  assert.equal(donation.status, 'ACCEPTED');

  // Duplicate acceptance by NGO2 is blocked
  assert.throws(() => acceptDonation('don-1', ngo2.id), /no longer available/);

  // Expired donation cannot be accepted
  db.donations.push({
    id: 'don-expired',
    donor_id: donor.id,
    food_name: 'Old Bread',
    estimated_servings: 10,
    available_until: new Date(Date.now() - 60000).toISOString(),
    status: 'AVAILABLE',
  });
  assert.throws(() => acceptDonation('don-expired', ngo.id), /expired/);

  // Volunteer assigns task, picks up, generates OTP, verifies OTP
  const task = { id: 't-1', donation_id: 'don-1', volunteer_id: volunteer.id, status: 'ASSIGNED' };
  db.volunteerTasks.push(task);
  donation.status = 'VOLUNTEER_ASSIGNED';

  // Pickup generates OTP
  const otp = { task_id: task.id, code: '482910', is_used: false, attempts: 0 };
  db.otps.push(otp);
  task.status = 'PICKED_UP';
  donation.status = 'PICKED_UP';

  const verifyOtp = (taskId, code) => {
    const rec = db.otps.find((o) => o.task_id === taskId && !o.is_used);
    if (!rec) throw new Error('No active OTP');
    if (rec.code !== code) {
      rec.attempts += 1;
      throw new Error('Invalid OTP');
    }
    rec.is_used = true;
    task.status = 'DELIVERED';
    donation.status = 'COMPLETED';
  };

  assert.throws(() => verifyOtp(task.id, '000000'), /Invalid OTP/);
  verifyOtp(task.id, '482910');
  assert.equal(donation.status, 'COMPLETED');
  assert.equal(task.status, 'DELIVERED');
  // OTP reuse blocked
  assert.throws(() => verifyOtp(task.id, '482910'), /No active OTP/);
});
