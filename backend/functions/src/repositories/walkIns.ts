import { FieldValue, getFirestore, type DocumentSnapshot } from 'firebase-admin/firestore';
import type { VehicleType } from '../../../shared/types';

const walkInsCol = () => getFirestore().collection('walkIns');

export async function getWalkInDoc(walkInId: string): Promise<DocumentSnapshot> {
  return walkInsCol().doc(walkInId).get();
}

export async function recordWalkInDoc(input: {
  lotId: string;
  attendantUid: string;
  plate: string;
  vehicleType: VehicleType;
}): Promise<string> {
  const ref = walkInsCol().doc();
  await ref.set({ ...input, status: 'open', createdAt: FieldValue.serverTimestamp() });
  return ref.id;
}

export async function closeWalkInDoc(
  walkInId: string,
  amountPaise: number,
  paidBy: 'cash' | 'upi',
): Promise<void> {
  await walkInsCol()
    .doc(walkInId)
    .set(
      { status: 'closed', amountPaise, paidBy, closedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
}
