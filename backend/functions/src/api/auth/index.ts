import { getAuth } from 'firebase-admin/auth';
import { authSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import {
  anonymizeUserDoc,
  deleteUserPersonalSubcollections,
  ensureUserDoc,
  getUserDoc,
  listUserVehicles,
  recordUserConsent,
  updateUserProfile,
} from '../../repositories/users';
import { listBookingsForDriver } from '../../repositories/bookings';
import { listPassesForDriver } from '../../repositories/passes';
import type { Role } from '../../../../shared/types';

/** Consents every driver must record before using the app (Section 12). */
const REQUIRED_CONSENTS = ['terms', 'privacy'];

export const bootstrapSession = defineCallable(
  authSchemas.bootstrapSessionSchema,
  async (_data, request) => {
    const uid = request.auth!.uid;
    const role = (request.auth!.token.role as Role | undefined) ?? 'driver';
    const snap = await ensureUserDoc(uid, role);
    const profile = snap.data() ?? {};
    const consents = (profile.consents ?? {}) as Record<string, unknown>;
    const pendingActions = REQUIRED_CONSENTS.filter((p) => !(p in consents)).map(
      (p) => `consent:${p}`,
    );
    return { profile: { ...profile, uid }, role, pendingActions };
  },
);

export const updateProfile = defineCallable(
  authSchemas.updateProfileSchema,
  async (data, request) => {
    const uid = request.auth!.uid;
    await updateUserProfile(uid, data);
    return { ok: true };
  },
);

export const recordConsent = defineCallable(
  authSchemas.recordConsentSchema,
  async (data, request) => {
    const uid = request.auth!.uid;
    await recordUserConsent(uid, data.purpose, data.version);
    return { ok: true };
  },
);

/** DPDP Act 2023 right to access/portability: everything personal this app holds about the caller. */
export const exportMyData = defineCallable(
  authSchemas.exportMyDataSchema,
  async (_data, request) => {
    const uid = request.auth!.uid;
    const [profileSnap, vehiclesSnap, bookingsSnap, passesSnap] = await Promise.all([
      getUserDoc(uid),
      listUserVehicles(uid),
      listBookingsForDriver(uid),
      listPassesForDriver(uid),
    ]);

    return {
      profile: profileSnap.exists ? { uid, ...profileSnap.data() } : null,
      vehicles: vehiclesSnap.docs.map((d) => ({ vehicleId: d.id, ...d.data() })),
      bookings: bookingsSnap.docs.map((d) => ({ bookingId: d.id, ...d.data() })),
      passes: passesSnap.docs.map((d) => ({ passId: d.id, ...d.data() })),
    };
  },
);

/**
 * DPDP Act 2023 right to erasure. Personal-only data is deleted; booking,
 * payment and ledger records are retained (statutory financial
 * recordkeeping) but the profile is scrubbed first, so they no longer
 * carry the driver's name or email. The Auth account itself is deleted,
 * so sign-in is no longer possible.
 */
export const deleteMyAccount = defineCallable(
  authSchemas.deleteMyAccountSchema,
  async (_data, request) => {
    const uid = request.auth!.uid;
    await anonymizeUserDoc(uid);
    await deleteUserPersonalSubcollections(uid);
    await getAuth().deleteUser(uid);
    return { ok: true };
  },
);
