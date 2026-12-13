import { geohashQueryBounds } from 'geofire-common';
import type { LatLng } from '../../../../shared/types';

/**
 * Section 08: geofire-common's geohashQueryBounds splits a radius search
 * into one or more [start, end] geohash prefix ranges. Each range becomes
 * one Firestore range query on the `geo.geohash` field; the union of
 * results is a superset of the real radius, so callers must still filter
 * by actual distance (geohash ranges are rectangular, not circular).
 */
export function geohashRangesForRadius(center: LatLng, radiusM: number): Array<[string, string]> {
  return geohashQueryBounds([center.lat, center.lng], radiusM);
}
