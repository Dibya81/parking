import { describe, expect, it } from 'vitest';
import {
  addMinutes,
  ceilTo15Min,
  floorTo15Min,
  inventoryDayKey,
  slotIndexOf,
} from '../../../src/core/utils/time';

describe('time', () => {
  it('floors and ceils to the 15-minute grid', () => {
    const d = new Date('2026-01-10T10:07:00.000Z');
    expect(floorTo15Min(d).toISOString()).toBe('2026-01-10T10:00:00.000Z');
    expect(ceilTo15Min(d).toISOString()).toBe('2026-01-10T10:15:00.000Z');
  });

  it('computes the IST slot index across a UTC midnight boundary', () => {
    // 18:35 UTC = 00:05 IST next day -> slot 0
    const d = new Date('2026-01-10T18:35:00.000Z');
    expect(slotIndexOf(d)).toBe(0);
  });

  it('keys the inventory day by IST, not UTC', () => {
    // 19:00 UTC on 9 Jan = 00:30 IST on 10 Jan
    const d = new Date('2026-01-09T19:00:00.000Z');
    expect(inventoryDayKey(d)).toBe('2026-01-10');
  });

  it('adds minutes', () => {
    const d = new Date('2026-01-10T10:00:00.000Z');
    expect(addMinutes(d, 10).toISOString()).toBe('2026-01-10T10:10:00.000Z');
  });
});
