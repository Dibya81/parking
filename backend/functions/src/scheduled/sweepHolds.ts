import { onSchedule } from 'firebase-functions/v2/scheduler';
import { REGION } from '../config';
import { listExpiredHeldBookings, releaseBooking } from '../repositories/bookings';

/**
 * Section 09: Cloud Tasks would give precise per-booking hold expiry, but
 * the Tasks emulator needs a `firebase init`-created queue this project
 * does not have configured yet (see the Phase 0 note on it). A one-minute
 * sweep is the primary mechanism for now -- within the 10-minute hold
 * window this is a negligible amount of slack, and it is simple to test
 * directly, with no queue emulation required.
 */
export const sweepHolds = onSchedule({ schedule: 'every 1 minutes', region: REGION }, async () => {
  const snap = await listExpiredHeldBookings(new Date());
  await Promise.all(snap.docs.map((doc) => releaseBooking(doc.id, 'EXPIRED')));
});
