import { FieldValue, getFirestore, type DocumentSnapshot } from 'firebase-admin/firestore';

const disputesCol = () => getFirestore().collection('disputes');

export async function createDisputeDoc(input: {
  bookingId: string;
  driverUid: string;
  type: string;
  message: string;
}): Promise<string> {
  const ref = disputesCol().doc();
  await ref.set({ ...input, status: 'open', createdAt: FieldValue.serverTimestamp() });
  return ref.id;
}

export async function getDisputeDoc(disputeId: string): Promise<DocumentSnapshot> {
  return disputesCol().doc(disputeId).get();
}

export async function resolveDisputeDoc(
  disputeId: string,
  input: { outcome: 'upheld' | 'rejected'; refundPaise: number; resolvedBy: string },
): Promise<void> {
  await disputesCol()
    .doc(disputeId)
    .set({ status: 'resolved', ...input, resolvedAt: FieldValue.serverTimestamp() }, { merge: true });
}
