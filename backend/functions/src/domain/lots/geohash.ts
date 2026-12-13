import { geohashForLocation } from 'geofire-common';
import type { LatLng } from '../../../../shared/types';

/** Section 06: lots store a geohash (geofire-common) for bounded range queries. */
export function computeLotGeohash(geo: LatLng): string {
  return geohashForLocation([geo.lat, geo.lng]);
}
