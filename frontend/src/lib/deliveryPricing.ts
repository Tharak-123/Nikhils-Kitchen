/** Location-based delivery distance & dynamic pricing calculator (Nikhil's Cloud Kitchen origin). */

export const KITCHEN_ORIGIN = {
  lat: 14.7502,
  lng: 78.5481,
  label: "Nikhil's Cloud Kitchen · Proddatur",
} as const;

export interface AreaPin {
  label: string;
  distanceKm: number;
  lat: number;
  lng: number;
}

export const DELIVERY_AREA_PINS: AreaPin[] = [
  { label: "Bollavaram", distanceKm: 0.9, lat: 14.7548, lng: 78.5435 },
  { label: "YMR Colony", distanceKm: 1.8, lat: 14.7425, lng: 78.5592 },
  { label: "Sai Nagar", distanceKm: 2.6, lat: 14.7365, lng: 78.5675 },
  { label: "Mydukur Rd", distanceKm: 3.2, lat: 14.7695, lng: 78.5702 },
  { label: "Korrapadu Rd", distanceKm: 4.8, lat: 14.7165, lng: 78.5220 },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(a))) * 10) / 10;
}

/**
 * Dynamic Customer Delivery Pricing Rule:
 * - 0 to 2 km: ₹25 minimum base fee
 * - > 2 km: ₹25 + ₹10 per additional km (rounded up to nearest rupee)
 */
export function calculateDistanceDeliveryFee(
  distanceKm: number,
  baseFee = 25,
  freeKmLimit = 2,
  perKmRate = 10,
): number {
  const d = Math.max(0, Number.isFinite(distanceKm) ? Math.round(distanceKm * 100) / 100 : 1.5);
  const minBase = Math.max(25, baseFee);
  if (d <= freeKmLimit) return minBase;
  const extra = Math.round((d - freeKmLimit) * perKmRate * 10000) / 10000;
  return minBase + Math.ceil(extra);
}

/** Computes net trip earnings for a completed distance run. */
export function computeTripEarnings(distanceKm: number): number {
  const customerFee = calculateDistanceDeliveryFee(distanceKm);
  return Math.max(23, customerFee - 2);
}
