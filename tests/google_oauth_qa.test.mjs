import test from 'node:test';
import assert from 'node:assert/strict';

const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://localhost:5174',
  'https://varikutirushiswar11-creator.github.io',
]);

function validateRedirectOrigin(origin) {
  if (!ALLOWED_ORIGINS.has(origin)) {
    throw new Error(`Disallowed OAuth redirect origin: ${origin}`);
  }
  return true;
}

function resolveGoogleUser(authUser, db) {
  const existing = db.profiles.find((p) => p.id === authUser.id);
  if (existing) {
    if (existing.is_suspended) throw new Error('Account suspended');
    return { status: 'EXISTING', profile: existing };
  }
  if (!authUser.email_confirmed_at) {
    throw new Error('Google email must be verified before creating a FoodBridge profile.');
  }
  return { status: 'NEEDS_PROFILE_COMPLETION', authUser };
}

function completeOAuthProfile(authUser, input, db) {
  if (input.role === 'ADMIN') {
    throw new Error('Admin accounts cannot be created via public registration.');
  }
  if (db.profiles.some((p) => p.id === authUser.id)) {
    throw new Error('Duplicate profile prevented.');
  }
  const profile = {
    id: authUser.id,
    email: authUser.email,
    full_name: input.full_name,
    phone: input.phone,
    role: input.role,
    is_suspended: false,
  };
  db.profiles.push(profile);
  if (input.role === 'DONOR') {
    db.donorProfiles.push({ user_id: authUser.id, business_name: input.business_name });
  } else if (input.role === 'NGO') {
    db.ngoProfiles.push({
      user_id: authUser.id,
      organisation_name: input.organisation_name,
      verification_status: 'PENDING',
    });
  } else if (input.role === 'VOLUNTEER') {
    db.volunteerProfiles.push({
      user_id: authUser.id,
      address: input.address,
      service_area: input.service_area,
      is_available: input.is_available,
    });
  }
  return profile;
}

function verifyCommandCenterAdmin(authUser, db) {
  const prof = db.profiles.find((p) => p.id === authUser.id);
  const adm = db.adminProfiles.find((a) => a.user_id === authUser.id);
  if (!prof || prof.role !== 'ADMIN' || prof.is_suspended || !adm || !adm.is_active) {
    throw new Error(
      'Access Denied: Your Google account is not authorized to access the FOODBRIDGE Command Center.'
    );
  }
  return { prof, adm };
}

test('OAuth Allowlist: rejects arbitrary untrusted redirect origins', () => {
  assert.equal(validateRedirectOrigin('https://varikutirushiswar11-creator.github.io'), true);
  assert.throws(() => validateRedirectOrigin('https://evil-phishing.example.com'), /Disallowed/);
});

test('Safe Account Linking: rejects unverified Google email', () => {
  const db = { profiles: [], donorProfiles: [], ngoProfiles: [], volunteerProfiles: [], adminProfiles: [] };
  assert.throws(
    () => resolveGoogleUser({ id: 'g-1', email: 'u@gmail.com', email_confirmed_at: null }, db),
    /must be verified/
  );
});

test('Donor, NGO (PENDING), and Volunteer Google Registration & Existing Login without duplicates', () => {
  const db = { profiles: [], donorProfiles: [], ngoProfiles: [], volunteerProfiles: [], adminProfiles: [] };

  // 1. New Donor Google
  const donorAuth = { id: 'uid-d1', email: 'donor@gmail.com', email_confirmed_at: '2026-12-24T00:00:00Z' };
  assert.equal(resolveGoogleUser(donorAuth, db).status, 'NEEDS_PROFILE_COMPLETION');
  completeOAuthProfile(donorAuth, { role: 'DONOR', full_name: 'Aarav', phone: '999', business_name: 'GreenLeaf' }, db);
  assert.equal(resolveGoogleUser(donorAuth, db).status, 'EXISTING');
  assert.equal(db.profiles.length, 1);

  // 2. New NGO Google -> PENDING verification
  const ngoAuth = { id: 'uid-n1', email: 'ngo@gmail.com', email_confirmed_at: '2026-12-24T00:00:00Z' };
  completeOAuthProfile(ngoAuth, { role: 'NGO', full_name: 'Meera', phone: '888', organisation_name: 'HopeHaven' }, db);
  assert.equal(db.ngoProfiles[0].verification_status, 'PENDING');

  // 3. New Volunteer Google -> address & service_area saved
  const volAuth = { id: 'uid-v1', email: 'vol@gmail.com', email_confirmed_at: '2026-12-24T00:00:00Z' };
  completeOAuthProfile(volAuth, { role: 'VOLUNTEER', full_name: 'Kabir', phone: '777', address: 'MG Rd', service_area: 'Indiranagar', is_available: true }, db);
  assert.equal(db.volunteerProfiles[0].service_area, 'Indiranagar');

  // 4. Cannot register ADMIN publicly
  assert.throws(
    () => completeOAuthProfile({ id: 'uid-x', email: 'x@gmail.com' }, { role: 'ADMIN', full_name: 'X', phone: '1' }, db),
    /Admin accounts cannot be created/
  );
});

test('Command Center Google Auth: allows authorized Admin, rejects Donor/non-admin Google accounts', () => {
  const db = {
    profiles: [
      { id: 'uid-d1', email: 'donor@gmail.com', role: 'DONOR', is_suspended: false },
      { id: 'uid-a1', email: 'admin@foodbridge.org', role: 'ADMIN', is_suspended: false },
    ],
    adminProfiles: [{ user_id: 'uid-a1', staff_role: 'SUPER_ADMIN', is_active: true }],
  };

  assert.throws(() => verifyCommandCenterAdmin({ id: 'uid-d1' }, db), /Access Denied/);
  assert.throws(() => verifyCommandCenterAdmin({ id: 'uid-unknown' }, db), /Access Denied/);
  const res = verifyCommandCenterAdmin({ id: 'uid-a1' }, db);
  assert.equal(res.adm.staff_role, 'SUPER_ADMIN');
});
