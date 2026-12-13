import { describe, expect, it } from 'vitest';
import { computeParkingChargePaise, type RateSlab } from '../../../src/domain/pricing/computePrice';
import { selectApplicableSlab } from '../../../src/domain/pricing/selectSlab';

const slab: RateSlab = {
  firstBlockMinutes: 30,
  firstBlockPaise: 2000,
  perHourPaise: 1500,
  dailyCapPaise: 10_000,
};

describe('computeParkingChargePaise', () => {
  it('charges only the first block within it', () => {
    expect(computeParkingChargePaise(slab, 20)).toBe(2000);
    expect(computeParkingChargePaise(slab, 30)).toBe(2000);
  });

  it('bills whole hours beyond the first block, rounding up', () => {
    // 30 min block + 61 min -> 2 extra hours
    expect(computeParkingChargePaise(slab, 30 + 61)).toBe(2000 + 2 * 1500);
  });

  it('caps a single day at dailyCapPaise', () => {
    expect(computeParkingChargePaise(slab, 30 + 10 * 60)).toBe(10_000);
  });

  it('applies the daily cap per 24h period on multi-day stays', () => {
    expect(computeParkingChargePaise(slab, 2 * 24 * 60)).toBe(2 * 10_000);
  });

  it('rejects a non-positive duration', () => {
    expect(() => computeParkingChargePaise(slab, 0)).toThrow();
  });
});

describe('selectApplicableSlab', () => {
  const weekdaySlab: RateSlab = { ...slab, daysOfWeek: [1, 2, 3, 4, 5] };
  const weekendSlab: RateSlab = { ...slab, firstBlockPaise: 3000, daysOfWeek: [0, 6] };

  it('picks the rule matching the vehicle type and day of week', () => {
    // 2026-01-05 is a Monday in IST.
    const picked = selectApplicableSlab(
      [
        { vehicleType: 'car', slab: weekdaySlab },
        { vehicleType: 'car', slab: weekendSlab },
      ],
      'car',
      '2026-01-05T04:00:00.000Z',
    );
    expect(picked).toBe(weekdaySlab);
  });

  it('falls through to a weekend rule on Saturday', () => {
    // 2026-01-03 is a Saturday in IST.
    const picked = selectApplicableSlab(
      [
        { vehicleType: 'car', slab: weekdaySlab },
        { vehicleType: 'car', slab: weekendSlab },
      ],
      'car',
      '2026-01-03T04:00:00.000Z',
    );
    expect(picked).toBe(weekendSlab);
  });

  it('returns null when no rule matches the vehicle type', () => {
    const picked = selectApplicableSlab([{ vehicleType: 'bike', slab }], 'car', '2026-01-05T04:00:00.000Z');
    expect(picked).toBeNull();
  });
});
