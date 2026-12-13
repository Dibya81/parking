import { describe, expect, it } from 'vitest';
import {
  applySlotDelta,
  bookableCapacity,
  hasRoomInAllSlots,
  slotSpansForRange,
} from '../../../src/domain/inventory/slots';

describe('slotSpansForRange', () => {
  it('covers a same-day range with one day entry', () => {
    const spans = slotSpansForRange(
      new Date('2026-01-05T04:00:00.000Z'), // 09:30 IST
      new Date('2026-01-05T05:00:00.000Z'), // 10:30 IST
    );
    expect(spans).toHaveLength(1);
    expect(spans[0]!.dayKey).toBe('2026-01-05');
    expect(spans[0]!.slotIndices.length).toBeGreaterThan(0);
  });

  it('splits a midnight-crossing range into two day entries', () => {
    const spans = slotSpansForRange(
      new Date('2026-01-05T17:00:00.000Z'), // 22:30 IST
      new Date('2026-01-05T20:00:00.000Z'), // next day 01:30 IST
    );
    expect(spans.map((s) => s.dayKey).sort()).toEqual(['2026-01-05', '2026-01-06']);
  });

  it('rejects a non-positive range', () => {
    const t = new Date('2026-01-05T04:00:00.000Z');
    expect(() => slotSpansForRange(t, t)).toThrow();
  });
});

describe('bookableCapacity', () => {
  it('floors to a whole space', () => {
    expect(bookableCapacity(100, 3000)).toBe(30);
    expect(bookableCapacity(7, 3000)).toBe(2);
  });
});

describe('hasRoomInAllSlots / applySlotDelta', () => {
  it('detects room only when every targeted slot is below capacity', () => {
    const counts = applySlotDelta(new Array(96).fill(0), [10, 11], 1);
    expect(hasRoomInAllSlots(counts, [10, 11], 2)).toBe(true);
    expect(hasRoomInAllSlots(counts, [10, 11], 1)).toBe(false);
  });

  it('never drops a count below zero', () => {
    const counts = applySlotDelta(new Array(96).fill(0), [5], -1);
    expect(counts[5]).toBe(0);
  });
});
