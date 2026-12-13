import type { Transaction } from 'firebase-admin/firestore';
import { getFirestore } from 'firebase-admin/firestore';
import {
  applySlotDelta,
  bookableCapacity,
  hasRoomInAllSlots,
  SLOTS_PER_DAY,
  type DaySlotSpan,
} from '../domain/inventory/slots';
import { inventoryDayKey, slotIndexOf } from '../core/utils/time';
import type { VehicleType } from '../../../shared/types';

function inventoryDocRef(lotId: string, dayKey: string) {
  return getFirestore().collection('lots').doc(lotId).collection('inventory').doc(dayKey);
}

async function readCounts(
  tx: Transaction,
  lotId: string,
  vehicleType: VehicleType,
  spans: readonly DaySlotSpan[],
) {
  const refs = spans.map((s) => inventoryDocRef(lotId, s.dayKey));
  const snaps = await Promise.all(refs.map((r) => tx.get(r)));
  const counts = snaps.map((snap) => {
    const stored = snap.data()?.[vehicleType] as number[] | undefined;
    return stored ?? new Array<number>(SLOTS_PER_DAY).fill(0);
  });
  return { refs, counts };
}

/**
 * Section 06/08: holds one unit of inventory across every 15-minute slot a
 * booking spans, inside the caller's transaction (every inventory change
 * must be transactional per the non-negotiable rules). Returns false
 * without writing anything if any targeted slot is already full.
 */
export async function tryHoldInventory(
  tx: Transaction,
  lotId: string,
  vehicleType: VehicleType,
  spans: readonly DaySlotSpan[],
  capacity: number,
): Promise<boolean> {
  const { refs, counts } = await readCounts(tx, lotId, vehicleType, spans);
  const allOk = spans.every((span, i) => hasRoomInAllSlots(counts[i]!, span.slotIndices, capacity));
  if (!allOk) return false;

  spans.forEach((span, i) => {
    const next = applySlotDelta(counts[i]!, span.slotIndices, 1);
    tx.set(refs[i]!, { [vehicleType]: next }, { merge: true });
  });
  return true;
}

/**
 * Read-only snapshot of free spots right now, for display only (Section
 * 15b: driver/partner/admin screens that show "X free" without holding
 * anything). Not transactional -- a plain read is enough since nothing is
 * reserved by looking.
 */
export async function getAvailabilityNow(
  lotId: string,
  capacity: { car: number; bike: number },
  bookableShareBps: number,
): Promise<{ car: number; bike: number }> {
  const now = new Date();
  const dayKey = inventoryDayKey(now);
  const slot = slotIndexOf(now);
  const snap = await inventoryDocRef(lotId, dayKey).get();
  const data = snap.data();
  const carBookable = bookableCapacity(capacity.car, bookableShareBps);
  const bikeBookable = bookableCapacity(capacity.bike, bookableShareBps);
  const carUsed = (data?.car as number[] | undefined)?.[slot] ?? 0;
  const bikeUsed = (data?.bike as number[] | undefined)?.[slot] ?? 0;
  return {
    car: Math.max(0, carBookable - carUsed),
    bike: Math.max(0, bikeBookable - bikeUsed),
  };
}

/** Releases a previously held unit of inventory, e.g. on expiry or cancellation. */
export async function releaseInventory(
  tx: Transaction,
  lotId: string,
  vehicleType: VehicleType,
  spans: readonly DaySlotSpan[],
): Promise<void> {
  const { refs, counts } = await readCounts(tx, lotId, vehicleType, spans);
  spans.forEach((span, i) => {
    const next = applySlotDelta(counts[i]!, span.slotIndices, -1);
    tx.set(refs[i]!, { [vehicleType]: next }, { merge: true });
  });
}
