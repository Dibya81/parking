import { FieldValue, getFirestore, type DocumentSnapshot } from 'firebase-admin/firestore';
import type { GateMode, LotStatus, Sector, VehicleType } from '../../../shared/types';

const lotsCol = () => getFirestore().collection('lots');

export async function getLotDoc(lotId: string): Promise<DocumentSnapshot> {
  return lotsCol().doc(lotId).get();
}

export interface CreateLotInput {
  partnerId: string;
  partnerName: string;
  name: string;
  address: string;
  geo: { lat: number; lng: number; geohash: string };
  sector: Sector;
  capacity: { car: number; bike: number };
  bookableShareBps: number;
  hours: { open: string; close: string };
  gateMode: GateMode;
}

export async function createLotDoc(input: CreateLotInput): Promise<string> {
  const ref = lotsCol().doc();
  await ref.set({
    ...input,
    status: 'draft' satisfies LotStatus,
    rating: null,
    liveOccupied: { car: 0, bike: 0 },
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export async function updateLotDoc(lotId: string, fields: Record<string, unknown>): Promise<void> {
  await lotsCol().doc(lotId).set(fields, { merge: true });
}

export async function setLotStatus(lotId: string, status: LotStatus): Promise<void> {
  await lotsCol().doc(lotId).set({ status }, { merge: true });
}

interface RateSlab {
  firstBlockMinutes: number;
  firstBlockPaise: number;
  perHourPaise: number;
  dailyCapPaise: number;
  daysOfWeek?: number[];
  timeWindow?: { open: string; close: string };
}

export async function setLotPricing(
  lotId: string,
  rules: ReadonlyArray<{ vehicleType: VehicleType; slab: RateSlab }>,
): Promise<void> {
  const col = lotsCol().doc(lotId).collection('pricing');
  const batch = getFirestore().batch();
  const existing = await col.get();
  for (const doc of existing.docs) batch.delete(doc.ref);
  for (const rule of rules) {
    batch.set(col.doc(), { vehicleType: rule.vehicleType, ...rule.slab });
  }
  await batch.commit();
}

export async function getLotPricing(lotId: string) {
  return lotsCol().doc(lotId).collection('pricing').get();
}

export async function addLotClosure(
  lotId: string,
  input: { from: string; to: string; reason: string; createdBy: string },
): Promise<string> {
  const ref = lotsCol().doc(lotId).collection('closures').doc();
  await ref.set({ ...input, createdAt: FieldValue.serverTimestamp() });
  return ref.id;
}
