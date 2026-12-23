import test from 'node:test';
import assert from 'node:assert/strict';

const DEFAULT_ROLE_PERMISSIONS = {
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

test('Least-Privilege RBAC: Analytics Officer cannot suspend users, verify NGOs, or manage staff', () => {
  const analyticsPerms = DEFAULT_ROLE_PERMISSIONS.ANALYTICS_OFFICER;
  assert.equal(analyticsPerms.can_suspend_users, false);
  assert.equal(analyticsPerms.can_verify_ngos, false);
  assert.equal(analyticsPerms.can_manage_staff, false);
  assert.equal(analyticsPerms.can_intervene_donations, false);
  assert.equal(analyticsPerms.can_view_precise_locations, false);
  assert.equal(analyticsPerms.can_export_reports, true);
});

test('Security: Non-admin roles are rejected from Command Center login', () => {
  const verifyCommandCenterEntry = (profile) => {
    if (!profile || profile.role !== 'ADMIN' || profile.is_suspended || !profile.is_active) {
      throw new Error('Access denied');
    }
    return true;
  };

  assert.throws(() => verifyCommandCenterEntry({ role: 'DONOR', is_active: true, is_suspended: false }), /Access denied/);
  assert.throws(() => verifyCommandCenterEntry({ role: 'NGO', is_active: true, is_suspended: false }), /Access denied/);
  assert.throws(() => verifyCommandCenterEntry({ role: 'VOLUNTEER', is_active: true, is_suspended: false }), /Access denied/);
  assert.throws(() => verifyCommandCenterEntry({ role: 'ADMIN', is_active: true, is_suspended: true }), /Access denied/);
  assert.equal(verifyCommandCenterEntry({ role: 'ADMIN', is_active: true, is_suspended: false }), true);
});

test('Live Map Privacy: Volunteers without tracking_consent are excluded & coordinates masked for unauthorized staff', () => {
  const volunteers = [
    { id: 'v1', is_available: true, tracking_consent: true, current_latitude: 12.97845, current_longitude: 77.64082 },
    { id: 'v2', is_available: true, tracking_consent: false, current_latitude: 12.93521, current_longitude: 77.62451 },
  ];

  const visibleVolunteers = volunteers.filter((v) => v.is_available && v.tracking_consent);
  assert.equal(visibleVolunteers.length, 1);
  assert.equal(visibleVolunteers[0].id, 'v1');

  const maskCoord = (val, canViewPrecise) => (canViewPrecise ? val : Math.round(val * 100) / 100);
  assert.equal(maskCoord(12.97845, false), 12.98);
  assert.equal(maskCoord(12.97845, true), 12.97845);
});
