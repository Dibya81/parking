import { attendantSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { toPricingRules } from '../driver/search';
import { ERROR_CODES, NilluError, forbidden, notFound } from '../../core/errors';
import { passSigningPrivateKey, policyDefaults } from '../../config';
import { derivePassPublicKey, verifyPassToken } from '../../domain/passes/sign';
import { computeOverstayDuesPaise, computeOverstayMinutes } from '../../domain/gates/overstay';
import { selectApplicableSlab } from '../../domain/pricing/selectSlab';
import {
  checkInBooking,
  checkOutBooking,
  findActiveBookingByPlate,
  getBookingDoc,
} from '../../repositories/bookings';
import { getLotPricing } from '../../repositories/lots';
import { gateEventWithClientIdExists, recordGateEvent } from '../../repositories/gateEvents';
import { getPassDoc } from '../../repositories/passes';
import { closeWalkInDoc, getWalkInDoc, recordWalkInDoc } from '../../repositories/walkIns';
import type { DocumentSnapshot } from 'firebase-admin/firestore';

function requireAttendantLots(request: {
  auth?: { token: Record<string, unknown> } | null;
}): string[] {
  const token = request.auth?.token;
  if (token?.role !== 'attendant') throw forbidden('Only an attendant can do this');
  return (token.lots as string[] | undefined) ?? [];
}

async function resolveBooking(
  lots: string[],
  input: { bookingId?: string; plate?: string },
  status: 'CONFIRMED' | 'CHECKED_IN',
): Promise<{ id: string; snap: DocumentSnapshot } | null> {
  if (input.bookingId) {
    const snap = await getBookingDoc(input.bookingId);
    if (!snap.exists || !lots.includes(snap.data()?.lotId as string)) return null;
    return { id: input.bookingId, snap };
  }
  for (const lotId of lots) {
    const result = await findActiveBookingByPlate(lotId, input.plate!, status);
    const doc = result.docs[0];
    if (doc) return { id: doc.id, snap: doc };
  }
  return null;
}

export const scanPass = defineCallable(
  attendantSchemas.scanPassSchema,
  async (data, request) => {
    const lots = requireAttendantLots(request);
    const publicKey = derivePassPublicKey(passSigningPrivateKey.value());
    const payload = verifyPassToken(data.token, publicKey);
    if (!payload) throw new NilluError(ERROR_CODES.SIGNATURE_INVALID, 'This pass is not valid');
    if (!lots.includes(payload.lotId)) throw forbidden('This pass is for a different lot');

    const passSnap = await getPassDoc(payload.passId);
    const status = (passSnap.data()?.status as string | undefined) ?? 'active';
    return { valid: status === 'active', status, payload };
  },
  { secrets: [passSigningPrivateKey] },
);

export const checkIn = defineCallable(attendantSchemas.checkInSchema, async (data, request) => {
  const lots = requireAttendantLots(request);
  const found = await resolveBooking(lots, data, 'CONFIRMED');
  if (!found) throw notFound('An eligible confirmed booking for this lot');

  if (data.clientEventId && (await gateEventWithClientIdExists(data.clientEventId))) {
    return { bookingId: found.id, status: 'CHECKED_IN' as const };
  }
  const result = await checkInBooking(found.id);
  if ('error' in result) {
    throw new NilluError(ERROR_CODES.INVALID_STATE_TRANSITION, 'Could not check this booking in');
  }
  await recordGateEvent({
    lotId: found.snap.data()?.lotId as string,
    bookingId: found.id,
    plate: (found.snap.data()?.plate as string | null) ?? null,
    direction: 'in',
    source: data.bookingId ? 'qr' : 'manual',
    actorUid: request.auth!.uid,
    deviceId: null,
    clientEventId: data.clientEventId ?? null,
    occurredAt: new Date().toISOString(),
  });
  return { bookingId: found.id, status: result.status };
});

export const checkOut = defineCallable(attendantSchemas.checkOutSchema, async (data, request) => {
  const lots = requireAttendantLots(request);
  const found = await resolveBooking(lots, data, 'CHECKED_IN');
  if (!found) throw notFound('An eligible checked-in booking for this lot');

  if (data.clientEventId && (await gateEventWithClientIdExists(data.clientEventId))) {
    return { bookingId: found.id, status: 'COMPLETED' as const, overstayDuesPaise: 0 };
  }

  const booking = found.snap.data()!;
  let overstayDuesPaise = 0;
  const now = new Date();
  const endAt = new Date(booking.endAt as string);
  const overstayMinutes = computeOverstayMinutes(endAt, now, policyDefaults.overstayGraceMinutes);
  if (overstayMinutes > 0) {
    const pricingSnap = await getLotPricing(booking.lotId as string);
    const rules = toPricingRules(pricingSnap.docs);
    const slab = selectApplicableSlab(
      rules,
      booking.vehicleType as 'car' | 'bike',
      booking.startAt as string,
    );
    if (slab) overstayDuesPaise = computeOverstayDuesPaise(overstayMinutes, slab.perHourPaise);
  }

  const result = await checkOutBooking(found.id, overstayDuesPaise);
  if ('error' in result) {
    throw new NilluError(ERROR_CODES.INVALID_STATE_TRANSITION, 'Could not check this booking out');
  }
  await recordGateEvent({
    lotId: booking.lotId as string,
    bookingId: found.id,
    plate: (booking.plate as string | null) ?? null,
    direction: 'out',
    source: data.bookingId ? 'qr' : 'manual',
    actorUid: request.auth!.uid,
    deviceId: null,
    clientEventId: data.clientEventId ?? null,
    occurredAt: now.toISOString(),
  });
  return {
    bookingId: found.id,
    status: result.status,
    overstayDuesPaise: result.overstayDuesPaise,
  };
});

export const lookupPlate = defineCallable(
  attendantSchemas.lookupPlateSchema,
  async (data, request) => {
    const lots = requireAttendantLots(request);
    if (!lots.includes(data.lotId)) throw forbidden('You are not assigned to this lot');

    const confirmed = await findActiveBookingByPlate(data.lotId, data.plate, 'CONFIRMED');
    const checkedIn = confirmed.empty
      ? await findActiveBookingByPlate(data.lotId, data.plate, 'CHECKED_IN')
      : confirmed;
    if (checkedIn.empty) return { found: false as const };

    const doc = checkedIn.docs[0]!;
    const booking = doc.data();
    return {
      found: true as const,
      bookingId: doc.id,
      status: booking.status as string,
      startAt: booking.startAt as string,
      endAt: booking.endAt as string,
      vehicleType: booking.vehicleType as string,
    };
  },
);

export const recordWalkIn = defineCallable(
  attendantSchemas.recordWalkInSchema,
  async (data, request) => {
    const lots = requireAttendantLots(request);
    if (!lots.includes(data.lotId)) throw forbidden('You are not assigned to this lot');

    const walkInId = await recordWalkInDoc({
      lotId: data.lotId,
      attendantUid: request.auth!.uid,
      plate: data.plate,
      vehicleType: data.vehicleType,
    });
    await recordGateEvent({
      lotId: data.lotId,
      bookingId: null,
      plate: data.plate,
      direction: 'in',
      source: 'manual',
      actorUid: request.auth!.uid,
      deviceId: null,
      clientEventId: null,
      occurredAt: new Date().toISOString(),
    });
    return { walkInId, status: 'open' as const };
  },
);

export const closeWalkIn = defineCallable(
  attendantSchemas.closeWalkInSchema,
  async (data, request) => {
    const walkInSnap = await getWalkInDoc(data.walkInId);
    if (!walkInSnap.exists) throw notFound('Walk-in');
    if (walkInSnap.data()?.attendantUid !== request.auth!.uid) {
      throw forbidden('This walk-in belongs to someone else');
    }
    await closeWalkInDoc(data.walkInId, data.amountPaise, data.paidBy);
    await recordGateEvent({
      lotId: walkInSnap.data()?.lotId as string,
      bookingId: null,
      plate: (walkInSnap.data()?.plate as string | null) ?? null,
      direction: 'out',
      source: 'manual',
      actorUid: request.auth!.uid,
      deviceId: null,
      clientEventId: null,
      occurredAt: new Date().toISOString(),
    });
    return { walkInId: data.walkInId, status: 'closed' as const };
  },
);

/**
 * Section 11: the attendant app queues check-in/check-out events while
 * offline and replays them once connectivity returns. `clientEventId` is
 * the dedupe key -- a replayed event that already landed is a no-op.
 */
export const syncOfflineQueue = defineCallable(
  attendantSchemas.syncOfflineQueueSchema,
  async (data, request) => {
    const lots = requireAttendantLots(request);
    const results: Array<{ clientEventId: string; status: string }> = [];

    for (const event of data.events) {
      if (await gateEventWithClientIdExists(event.clientEventId)) {
        results.push({ clientEventId: event.clientEventId, status: 'already_synced' });
        continue;
      }
      const targetStatus = event.kind === 'check_in' ? 'CONFIRMED' : 'CHECKED_IN';
      const found = await resolveBooking(lots, event, targetStatus);
      if (!found) {
        results.push({ clientEventId: event.clientEventId, status: 'booking_not_found' });
        continue;
      }

      if (event.kind === 'check_in') {
        const result = await checkInBooking(found.id);
        if ('error' in result) {
          results.push({ clientEventId: event.clientEventId, status: 'invalid_transition' });
          continue;
        }
      } else {
        const result = await checkOutBooking(found.id, 0);
        if ('error' in result) {
          results.push({ clientEventId: event.clientEventId, status: 'invalid_transition' });
          continue;
        }
      }
      await recordGateEvent({
        lotId: found.snap.data()?.lotId as string,
        bookingId: found.id,
        plate: (found.snap.data()?.plate as string | null) ?? null,
        direction: event.kind === 'check_in' ? 'in' : 'out',
        source: 'manual',
        actorUid: request.auth!.uid,
        deviceId: null,
        clientEventId: event.clientEventId,
        occurredAt: event.occurredAt,
      });
      results.push({ clientEventId: event.clientEventId, status: 'synced' });
    }

    return { results };
  },
);
