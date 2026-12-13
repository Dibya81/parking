import { FieldValue, getFirestore, type DocumentSnapshot } from 'firebase-admin/firestore';

const shiftsCol = () => getFirestore().collection('shifts');

export async function getShiftDoc(shiftId: string): Promise<DocumentSnapshot> {
  return shiftsCol().doc(shiftId).get();
}

export async function openShiftDoc(input: {
  lotId: string;
  attendantUid: string;
  openingFloat?: number;
}): Promise<string> {
  const ref = shiftsCol().doc();
  await ref.set({ ...input, status: 'open', openedAt: FieldValue.serverTimestamp() });
  return ref.id;
}

export async function closeShiftDoc(shiftId: string, closingFloat?: number): Promise<void> {
  await shiftsCol()
    .doc(shiftId)
    .set(
      {
        status: 'closed',
        closingFloat: closingFloat ?? null,
        closedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
}

export async function getOpenShift(attendantUid: string, lotId: string) {
  return shiftsCol()
    .where('attendantUid', '==', attendantUid)
    .where('lotId', '==', lotId)
    .where('status', '==', 'open')
    .limit(1)
    .get();
}
