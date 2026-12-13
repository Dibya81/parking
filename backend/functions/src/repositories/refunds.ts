import { FieldValue, getFirestore, type Transaction } from 'firebase-admin/firestore';
import type { RefundReason } from '../../../shared/types';

const refundsCol = () => getFirestore().collection('refunds');

export function createRefundDoc(
  tx: Transaction,
  input: { bookingId: string; amountPaise: number; reason: RefundReason },
) {
  const ref = refundsCol().doc();
  tx.set(ref, { ...input, status: 'pending', createdAt: FieldValue.serverTimestamp() });
  return ref;
}

/** Called after the (non-transactional) gateway refund call completes. */
export async function markRefundProcessed(refundId: string, gatewayRefundId: string): Promise<void> {
  await refundsCol().doc(refundId).set(
    { status: 'processed', gatewayRefundId, processedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
}

export async function markRefundFailed(refundId: string, errorMessage: string): Promise<void> {
  await refundsCol().doc(refundId).set({ status: 'failed', errorMessage }, { merge: true });
}
