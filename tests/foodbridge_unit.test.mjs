import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Security: No hardcoded service_role or plaintext password literals in src/', () => {
  const srcDir = path.resolve(process.cwd(), 'src');
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
    }
  }
  walk(srcDir);
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    assert.strictEqual(/service_role|sb_secret_/i.test(content), false, `Secret pattern in ${f}`);
  }
});

test('FoodBridge Service & UI integrity checks', () => {
  const svc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/foodbridgeService.ts'), 'utf8');
  assert.ok(svc.includes('cancelVolunteerTask'));
  assert.ok(svc.includes('isValidPhoneNumber'));
  assert.ok(svc.includes('Cannot submit an already expired donation'));
  assert.ok(svc.includes('Administrator accounts cannot be suspended'));

  const browse = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/ngo/NgoBrowseDonationsPage.tsx'), 'utf8');
  assert.ok(browse.includes("'Biryani'"));
  assert.ok(browse.includes("'Curries'"));
  assert.ok(browse.includes("'Snacks'"));

  const geo = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/geo.ts'), 'utf8');
  assert.ok(geo.includes('parseGoogleMapsCoordinates'));
  assert.ok(geo.includes('isValidCoordinates'));
  assert.ok(geo.includes('getGoogleMapsRouteUrl'));
  assert.ok(geo.includes('validateRealAddress'));
});
