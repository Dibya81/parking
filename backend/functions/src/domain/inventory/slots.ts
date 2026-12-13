import { ceilTo15Min, floorTo15Min, inventoryDayKey, slotIndexOf } from '../../core/utils/time';

export const SLOTS_PER_DAY = 96;
const SLOT_MS = 15 * 60 * 1000;

export interface DaySlotSpan {
  dayKey: string;
  slotIndices: number[];
}

/**
 * Section 06/08: inventory is tracked per lot per day, in 15-minute slots.
 * A booking spanning midnight (or several days) touches more than one day
 * document; this returns exactly which slots of which day docs it touches.
 */
export function slotSpansForRange(startAt: Date, endAt: Date): DaySlotSpan[] {
  if (endAt.getTime() <= startAt.getTime()) {
    throw new RangeError('endAt must be after startAt');
  }
  const start = floorTo15Min(startAt).getTime();
  const end = ceilTo15Min(endAt).getTime();

  const byDay = new Map<string, Set<number>>();
  for (let t = start; t < end; t += SLOT_MS) {
    const d = new Date(t);
    const dayKey = inventoryDayKey(d);
    const slot = slotIndexOf(d);
    if (!byDay.has(dayKey)) byDay.set(dayKey, new Set());
    byDay.get(dayKey)!.add(slot);
  }
  return Array.from(byDay.entries()).map(([dayKey, slots]) => ({
    dayKey,
    slotIndices: Array.from(slots).sort((a, b) => a - b),
  }));
}

/** Section 14: the bookable share of a lot's total capacity, floored to a whole space. */
export function bookableCapacity(totalCapacity: number, bookableShareBps: number): number {
  return Math.max(0, Math.floor((totalCapacity * bookableShareBps) / 10_000));
}

/** True only if every targeted slot has room under `capacity`. */
export function hasRoomInAllSlots(
  counts: readonly number[],
  slotIndices: readonly number[],
  capacity: number,
): boolean {
  return slotIndices.every((i) => (counts[i] ?? 0) < capacity);
}

/** Returns a new 96-length array with `delta` applied at each targeted slot, floored at 0. */
export function applySlotDelta(
  counts: readonly number[],
  slotIndices: readonly number[],
  delta: number,
): number[] {
  const next = Array.from({ length: SLOTS_PER_DAY }, (_, i) => counts[i] ?? 0);
  for (const i of slotIndices) {
    next[i] = Math.max(0, (next[i] ?? 0) + delta);
  }
  return next;
}
