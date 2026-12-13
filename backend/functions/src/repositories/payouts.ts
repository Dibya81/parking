import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';

const payoutsCol = () => getFirestore().collection('payouts');

export async function createPayoutDoc(input: {
  partnerId: string;
  amountPaise: number;
  transferId: string;
  status: 'processed' | 'failed';
  errorMessage?: string;
}): Promise<string> {
  const ref = payoutsCol().doc();
  await ref.set({ ...input, createdAt: FieldValue.serverTimestamp() });
  return ref.id;
}

export async function listPayoutsForPartnerInMonth(partnerId: string, monthStart: Date, monthEnd: Date) {
  return payoutsCol()
    .where('partnerId', '==', partnerId)
    .where('createdAt', '>=', Timestamp.fromDate(monthStart))
    .where('createdAt', '<', Timestamp.fromDate(monthEnd))
    .get();
}
