import { authSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { ensureUserDoc, recordUserConsent, updateUserProfile } from '../../repositories/users';
import type { Role } from '../../../../shared/types';

/** Consents every driver must record before using the app (Section 12). */
const REQUIRED_CONSENTS = ['terms', 'privacy'];

export const bootstrapSession = defineCallable(authSchemas.bootstrapSessionSchema, async (_data, request) => {
  const uid = request.auth!.uid;
  const role = (request.auth!.token.role as Role | undefined) ?? 'driver';
  const snap = await ensureUserDoc(uid, role);
  const profile = snap.data() ?? {};
  const consents = (profile.consents ?? {}) as Record<string, unknown>;
  const pendingActions = REQUIRED_CONSENTS.filter((p) => !(p in consents)).map((p) => `consent:${p}`);
  return { profile: { ...profile, uid }, role, pendingActions };
});

export const updateProfile = defineCallable(authSchemas.updateProfileSchema, async (data, request) => {
  const uid = request.auth!.uid;
  await updateUserProfile(uid, data);
  return { ok: true };
});

export const recordConsent = defineCallable(authSchemas.recordConsentSchema, async (data, request) => {
  const uid = request.auth!.uid;
  await recordUserConsent(uid, data.purpose, data.version);
  return { ok: true };
});
