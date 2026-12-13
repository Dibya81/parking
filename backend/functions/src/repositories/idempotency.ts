import { FieldValue, getFirestore, type Transaction } from 'firebase-admin/firestore';

const idempotencyCol = () => getFirestore().collection('idempotency');

/**
 * Non-negotiable rule: every creating endpoint takes an idempotency key.
 * Reading and writing this inside the same transaction as the operation it
 * guards means a retried request can never create two of the same thing,
 * even under concurrent retries.
 */
export async function readIdempotencyResult<T>(tx: Transaction, key: string): Promise<T | undefined> {
  const snap = await tx.get(idempotencyCol().doc(key));
  return snap.exists ? (snap.data()?.result as T) : undefined;
}

export function writeIdempotencyResult<T>(tx: Transaction, key: string, result: T): void {
  tx.set(idempotencyCol().doc(key), { result, createdAt: FieldValue.serverTimestamp() });
}
