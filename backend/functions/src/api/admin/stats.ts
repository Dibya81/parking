import { z } from 'zod';
import { getFirestore } from 'firebase-admin/firestore';
import { defineCallable } from '../../core/validation/callable';
import { forbidden } from '../../core/errors';
import { inventoryDayKey } from '../../core/utils/time';

const getOpsStatsSchema = z.object({ dayKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).strict();

function requireAdminScope(request: { auth?: { token: Record<string, unknown> } | null }, scope: string): void {
  const token = request.auth?.token;
  const scopes = (token?.scopes as string[] | undefined) ?? [];
  if (token?.role !== 'admin' || !scopes.includes(scope)) {
    throw forbidden(`Requires admin scope "${scope}"`);
  }
}

/** Section 10: the running counters `onBookingWritten` maintains, for the admin ops dashboard. */
export const getOpsStats = defineCallable(getOpsStatsSchema, async (data, request) => {
  requireAdminScope(request, 'ops');
  const dayKey = data.dayKey ?? inventoryDayKey(new Date());
  const snap = await getFirestore().collection('stats').doc(dayKey).get();
  return {
    dayKey,
    bookingsConfirmed: (snap.data()?.bookingsConfirmed as number | undefined) ?? 0,
    bookingsCancelled: (snap.data()?.bookingsCancelled as number | undefined) ?? 0,
    grossRevenuePaise: (snap.data()?.grossRevenuePaise as number | undefined) ?? 0,
  };
});
