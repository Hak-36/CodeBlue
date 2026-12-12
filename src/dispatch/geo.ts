import { EmergencyRequest, WaveNumber } from './types';

export function getDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function getWaveRadiusKm(wave: WaveNumber): number {
  if (wave === 1) return 3;
  if (wave === 2) return 10;
  return 20;
}

export function getWaveLabel(wave: WaveNumber): string {
  return `Wave ${wave} Scanning (Radius: ${getWaveRadiusKm(wave)}km)`;
}

export function buildMapsDirectionsUrl(
  userLat: number,
  userLng: number,
  pharmLat: number,
  pharmLng: number
): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${userLat},${userLng}&destination=${pharmLat},${pharmLng}`;
}

export interface RequestWithDistance {
  request: EmergencyRequest;
  distanceKm: number;
}

export function filterRequestsForPharmacist(
  requests: EmergencyRequest[],
  pharmacistId: string,
  pharmLat: number,
  pharmLng: number
): RequestWithDistance[] {
  return requests
    .filter(
      (req) =>
        req.status === 'SEARCHING' && !req.rejectedByIds.includes(pharmacistId)
    )
    .map((request) => ({
      request,
      distanceKm: getDistance(
        pharmLat,
        pharmLng,
        request.userLat,
        request.userLng
      ),
    }))
    .filter(({ request, distanceKm }) => distanceKm <= request.currentWaveRadius)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
