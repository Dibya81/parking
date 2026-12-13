export interface RateSlab {
  firstBlockMinutes: number;
  firstBlockPaise: number;
  perHourPaise: number;
  dailyCapPaise: number;
  daysOfWeek?: readonly number[];
  timeWindow?: { open: string; close: string };
}

const MINUTES_PER_DAY = 24 * 60;

function priceForOneDay(slab: RateSlab, minutes: number): number {
  const raw =
    minutes <= slab.firstBlockMinutes
      ? slab.firstBlockPaise
      : slab.firstBlockPaise + Math.ceil((minutes - slab.firstBlockMinutes) / 60) * slab.perHourPaise;
  return Math.min(raw, slab.dailyCapPaise);
}

/**
 * Section 08 pricing: a first-block flat fee, then per-hour billing beyond
 * it, capped at a daily maximum. A booking spanning multiple 24h periods is
 * billed day by day so the cap applies per day, not once for the whole stay.
 */
export function computeParkingChargePaise(slab: RateSlab, durationMinutes: number): number {
  if (durationMinutes <= 0) {
    throw new RangeError('durationMinutes must be positive');
  }
  let remaining = durationMinutes;
  let totalPaise = 0;
  while (remaining > 0) {
    const dayMinutes = Math.min(remaining, MINUTES_PER_DAY);
    totalPaise += priceForOneDay(slab, dayMinutes);
    remaining -= dayMinutes;
  }
  return totalPaise;
}
