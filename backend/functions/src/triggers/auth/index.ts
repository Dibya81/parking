import { HttpsError, beforeUserCreated, beforeUserSignedIn } from 'firebase-functions/v2/identity';
import { getFirestore } from 'firebase-admin/firestore';
import { REGION } from '../../config';
import { isAllowedPhoneNumber, isDisposableEmail } from '../../core/auth/validate';

/**
 * Runs before a new Firebase Auth user is created via any client sign-in
 * flow. Rejects accounts we cannot support yet and gives every new user
 * the `driver` role by default (Section 05); onboarding and invite flows
 * upgrade that claim afterwards.
 */
export const onBeforeUserCreated = beforeUserCreated({ region: REGION }, (event) => {
  const user = event.data;
  if (!isAllowedPhoneNumber(user?.phoneNumber)) {
    throw new HttpsError(
      'invalid-argument',
      'Only Indian (+91) phone numbers are supported at launch',
    );
  }
  if (isDisposableEmail(user?.email)) {
    throw new HttpsError('invalid-argument', 'Disposable email addresses are not allowed');
  }
  return { customClaims: { role: 'driver' } };
});

/**
 * Runs before every sign-in, including returning users. Blocks anyone an
 * admin has suspended (Section 05, Section 09 "suspendUser").
 */
export const onBeforeUserSignedIn = beforeUserSignedIn({ region: REGION }, async (event) => {
  const uid = event.data?.uid;
  if (!uid) return {};
  const snap = await getFirestore().collection('users').doc(uid).get();
  if (snap.exists && snap.data()?.status === 'suspended') {
    throw new HttpsError('permission-denied', 'This account has been suspended');
  }
  return {};
});
