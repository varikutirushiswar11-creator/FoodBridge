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

export function getNavigationUrl(
  lat: number,
  lng: number,
  provider: 'openstreetmap' | 'google' = 'openstreetmap'
): string {
  if (provider === 'google') {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  return `https://www.openstreetmap.org/directions?to=${lat},${lng}`;
}
