import { describe, expect, it } from 'vitest';
import { canTransitionLot } from '../../../src/domain/lots/status';
import { computeLotGeohash } from '../../../src/domain/lots/geohash';

describe('lot status transitions', () => {
  it('allows the happy path draft -> pending_review -> live', () => {
    expect(canTransitionLot('draft', 'pending_review')).toBe(true);
    expect(canTransitionLot('pending_review', 'live')).toBe(true);
  });

  it('allows rejection and suspension', () => {
    expect(canTransitionLot('pending_review', 'rejected')).toBe(true);
    expect(canTransitionLot('live', 'suspended')).toBe(true);
    expect(canTransitionLot('suspended', 'live')).toBe(true);
  });

  it('blocks skipping review or resurrecting a rejected lot straight to live', () => {
    expect(canTransitionLot('draft', 'live')).toBe(false);
    expect(canTransitionLot('rejected', 'live')).toBe(false);
  });
});

describe('lot geohash', () => {
  it('computes a stable geohash for a known coordinate', () => {
    // MG Road, Bengaluru
    const hash = computeLotGeohash({ lat: 12.9757, lng: 77.6058 });
    expect(hash).toMatch(/^[0-9b-hj-np-z]+$/);
    expect(hash.length).toBeGreaterThanOrEqual(9);
  });
});
