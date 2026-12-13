import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { ERROR_CODES, NilluError } from '../errors';

/**
 * Section 10 hardening: a fixed-window counter per (subject, action).
 * `rateLimits/{subject}_{action}_{windowBucket}` docs carry a `ttlAt`
 * field -- Firestore's TTL policy (configured once, by hand, in the
 * console; this server can't set that policy itself) prunes them, so
 * nothing here needs its own cleanup job.
 */
export async function enforceRateLimit(
  subject: string,
  action: string,
  maxPerWindow: number,
  windowSeconds: number,
): Promise<void> {
  const windowBucket = Math.floor(Date.now() / (windowSeconds * 1000));
  const ref = getFirestore().collection('rateLimits').doc(`${subject}_${action}_${windowBucket}`);

  const allowed = await getFirestore().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = (snap.data()?.count as number | undefined) ?? 0;
    if (count >= maxPerWindow) return false;
    tx.set(
      ref,
      { count: FieldValue.increment(1), ttlAt: new Date(Date.now() + windowSeconds * 2000) },
      { merge: true },
    );
    return true;
  });

  if (!allowed) {
    throw new NilluError(ERROR_CODES.RATE_LIMITED, 'Too many requests, please slow down');
  }
}
