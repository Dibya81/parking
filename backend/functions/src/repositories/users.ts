import { getAuth } from 'firebase-admin/auth';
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

export async function setUserStatus(uid: string, status: 'active' | 'suspended'): Promise<void> {
  await usersCol().doc(uid).set({ status }, { merge: true });
}

export async function recordUserConsent(
  uid: string,
  purpose: string,
  version: string,
): Promise<void> {
  await usersCol()
    .doc(uid)
    .set(
      { consents: { [purpose]: { version, at: FieldValue.serverTimestamp() } } },
      { merge: true },
    );
}

/** FCM push tokens the driver/partner/attendant app registered for itself under its own devices subcollection. */
export async function getUserDeviceTokens(uid: string): Promise<string[]> {
  const snap = await usersCol().doc(uid).collection('devices').get();
  return snap.docs
    .map((d) => d.data().token as string | undefined)
    .filter((t): t is string => Boolean(t));
}

export async function createUserNotification(
  uid: string,
  input: { title: string; body: string; kind: string; data?: Record<string, string> },
): Promise<string> {
  const ref = usersCol().doc(uid).collection('notifications').doc();
  await ref.set({ ...input, read: false, createdAt: FieldValue.serverTimestamp() });
  return ref.id;
}

/** The phone number lives on the Auth user record, not the Firestore profile. */
export async function getUserPhone(uid: string): Promise<string | undefined> {
  const user = await getAuth().getUser(uid);
  return user.phoneNumber ?? undefined;
}

export async function listUserVehicles(uid: string) {
  return usersCol().doc(uid).collection('vehicles').get();
}

export async function listUserNotifications(uid: string) {
  return usersCol().doc(uid).collection('notifications').get();
}

/**
 * DPDP Act erasure request: personal-only subcollections (vehicles,
 * push-token devices, notifications) are recursively deleted. Bookings,
 * payments and ledger entries are kept -- they are financial/tax records
 * under statutory retention, not personal profile data -- but with the
 * profile itself scrubbed by `anonymizeUserDoc`, they no longer carry the
 * driver's name or email.
 */
export async function deleteUserPersonalSubcollections(uid: string): Promise<void> {
  const db = getFirestore();
  const userRef = usersCol().doc(uid);
  await Promise.all([
    db.recursiveDelete(userRef.collection('vehicles')),
    db.recursiveDelete(userRef.collection('devices')),
    db.recursiveDelete(userRef.collection('notifications')),
  ]);
}

export async function anonymizeUserDoc(uid: string): Promise<void> {
  await usersCol()
    .doc(uid)
    .set(
      {
        name: FieldValue.delete(),
        email: FieldValue.delete(),
        status: 'deleted',
        consents: {},
        deletedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
}
