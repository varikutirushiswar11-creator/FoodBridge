export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function estimateTravelMinutes(distanceKm: number): number {
  // Average city speed ~22 km/h + 3 min pickup buffer
  return Math.max(5, Math.round((distanceKm / 22) * 60 + 3));
}

export function isValidCoordinates(lat?: number | null, lng?: number | null): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  return true;
}

/**
 * Extracts { lat, lng } from Google Maps share URLs or "lat, lng" strings.
 */
export function parseGoogleMapsCoordinates(input: string): { lat: number; lng: number } | null {
  const raw = String(input || '').trim();
  if (!raw) return null;

  // Match @lat,lng or ?q=lat,lng or ?ll=lat,lng or destination=lat,lng or plain "lat, lng"
  const patterns = [
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|destination|center)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/,
  ];
  for (const re of patterns) {
    const m = raw.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (isValidCoordinates(lat, lng)) {
        return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
      }
    }
  }
  return null;
}

export function getGoogleMapsViewUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function getGoogleMapsRouteUrl(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}&travelmode=driving`;
}

export function getNavigationUrl(
  lat: number,
  lng: number,
  provider: 'openstreetmap' | 'google' = 'google'
): string {
  if (provider === 'google') {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
  }
  return `https://www.openstreetmap.org/directions?to=${lat},${lng}`;
}

const JUNK_ADDRESS_WORDS = new Set([
  'hi', 'hii', 'hello', 'hey', 'test', 'testing', 'asdf', 'qwerty',
  'abc', 'abcd', 'xyz', 'na', 'n/a', 'none', 'nil', 'null', 'fake',
  'sample', 'demo', 'ok', 'yes', 'no', 'nothing', 'unknown', 'aaa', 'bbb'
]);

/**
 * Validates that a user-provided street/organisation address is real and complete.
 * Rejects placeholders like "hi", "hello", "test", single words, or gibberish.
 */
export function validateRealAddress(address?: string | null): { valid: boolean; reason?: string } {
  const clean = String(address || '').trim();
  if (clean.length < 10) {
    return {
      valid: false,
      reason: 'Please enter a complete street/area address (at least 10 characters, e.g. "MG Road, Tirupati 517501").',
    };
  }

  const lower = clean.toLowerCase();
  if (JUNK_ADDRESS_WORDS.has(lower)) {
    return {
      valid: false,
      reason: `"${clean}" is not a valid address. Please enter your real street, area, and city.`,
    };
  }

  if (/(.)\1{4,}/.test(lower)) {
    return {
      valid: false,
      reason: 'Address contains invalid repeating characters. Please enter a real address.',
    };
  }

  const words = clean.split(/[\s,]+/).filter((w) => w.length >= 2);
  if (words.length < 2) {
    return {
      valid: false,
      reason: 'Please include both street/area and city/town in your address.',
    };
  }

  if (words.every((w) => JUNK_ADDRESS_WORDS.has(w.toLowerCase()))) {
    return {
      valid: false,
      reason: 'Please enter a real physical address instead of placeholder words.',
    };
  }

  if (!/[a-zA-Z\u0C00-\u0C7F]{3,}/.test(clean)) {
    return {
      valid: false,
      reason: 'Address must include real street/city names (not just numbers or symbols).',
    };
  }

  return { valid: true };
}
