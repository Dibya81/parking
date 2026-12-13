import { describe, expect, it } from 'vitest';
import { distanceMeters } from '../../../src/domain/geo/distance';
import { geohashRangesForRadius } from '../../../src/domain/geo/bounds';

describe('distanceMeters', () => {
  it('is zero for the same point', () => {
    expect(distanceMeters({ lat: 12.9757, lng: 77.6058 }, { lat: 12.9757, lng: 77.6058 })).toBe(0);
  });

  it('matches the known MG Road -> Koramangala distance within 5%', () => {
    const d = distanceMeters({ lat: 12.9757, lng: 77.6058 }, { lat: 12.9352, lng: 77.6146 });
    expect(d).toBeGreaterThan(4300);
    expect(d).toBeLessThan(4800);
  });
});

describe('geohashRangesForRadius', () => {
  it('returns at least one [start, end] range covering the search radius', () => {
    const ranges = geohashRangesForRadius({ lat: 12.9757, lng: 77.6058 }, 2000);
    expect(ranges.length).toBeGreaterThan(0);
    for (const [start, end] of ranges) {
      expect(start <= end).toBe(true);
    }
  });
});
