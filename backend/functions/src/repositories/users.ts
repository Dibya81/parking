import { FieldValue, getFirestore, type DocumentSnapshot } from 'firebase-admin/firestore';
import type { Role } from '../../../shared/types';

const usersCol = () => getFirestore().collection('users');

export async function getUserDoc(uid: string): Promise<DocumentSnapshot> {
  return usersCol().doc(uid).get();
}

/** Creates the user's profile document on first contact, idempotently. */
export async function ensureUserDoc(uid: string, role: Role): Promise<DocumentSnapshot> {
  const ref = usersCol().doc(uid);
  const snap = await ref.get();
  if (snap.exists) return snap;
  await ref.set({
    role,
    status: 'active',
    consents: {},
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.get();
}

export async function updateUserProfile(
  uid: string,
  fields: { name?: string; email?: string },
): Promise<void> {
  await usersCol().doc(uid).set(fields, { merge: true });
}

export async function recordUserConsent(uid: string, purpose: string, version: string): Promise<void> {
  await usersCol()
    .doc(uid)
    .set({ consents: { [purpose]: { version, at: FieldValue.serverTimestamp() } } }, { merge: true });
}
