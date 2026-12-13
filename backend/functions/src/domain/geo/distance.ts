import { distanceBetween } from 'geofire-common';
import type { LatLng } from '../../../../shared/types';

/** Great-circle distance between two points, in metres. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  return distanceBetween([a.lat, a.lng], [b.lat, b.lng]) * 1000;
}
