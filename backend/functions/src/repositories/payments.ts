import { FieldValue, getFirestore, type DocumentSnapshot, type Transaction } from 'firebase-admin/firestore';

const paymentsCol = () => getFirestore().collection('payments');

export async function getPaymentDoc(razorpayPaymentId: string): Promise<DocumentSnapshot> {
  return paymentsCol().doc(razorpayPaymentId).get();
}

/**
 * Non-negotiable rule: every webhook handler (and confirmPayment, which
 * races it) must be idempotent. The Razorpay payment id is globally unique,
 * so its existence as a `payments/{id}` doc is the dedupe check: if it is
 * already there, this payment was already captured by whichever of the
 * two (callable or webhook) got there first.
 */
export async function paymentAlreadyRecorded(tx: Transaction, razorpayPaymentId: string): Promise<boolean> {
  const snap = await tx.get(paymentsCol().doc(razorpayPaymentId));
  return snap.exists;
}

export function recordPayment(
  tx: Transaction,
  razorpayPaymentId: string,
  fields: { bookingId: string; razorpayOrderId: string; amountPaise: number; source: 'confirmPayment' | 'webhook' },
): void {
  tx.set(paymentsCol().doc(razorpayPaymentId), {
    ...fields,
    status: 'captured',
    createdAt: FieldValue.serverTimestamp(),
  });
}
