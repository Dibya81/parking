import { onRequest } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { REGION, devicePepper } from '../config';
import { verifyDeviceKey } from '../domain/devices/auth';
import {
  checkInBooking,
  checkOutBooking,
  findActiveBookingByPlate,
} from '../repositories/bookings';
import { getDeviceDoc } from '../repositories/devices';
import { gateEventWithClientIdExists, recordGateEvent } from '../repositories/gateEvents';

const anprIngestSchema = z
  .object({
    deviceId: z.string().min(1),
    rawKey: z.string().min(1),
    plate: z.string().min(1),
    direction: z.enum(['in', 'out']),
    clientEventId: z.string().min(1).optional(),
    occurredAt: z.string().optional(),
  })
  .strict();

/**
 * Section 11: gate cameras are not Firebase Auth users -- they
 * authenticate with a per-device key, checked against its stored hash
 * (never the plaintext). This endpoint only reconciles against an
 * already-CONFIRMED/CHECKED_IN booking; it never creates a walk-in,
 * since a camera alone cannot tell us a vehicle type or collect cash.
 */
export const anprIngest = onRequest(
  { region: REGION, secrets: [devicePepper] },
  async (req, res) => {
    const parsed = anprIngestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_INPUT' });
      return;
    }
    const input = parsed.data;

    const deviceSnap = await getDeviceDoc(input.deviceId);
    if (!deviceSnap.exists || deviceSnap.data()?.status !== 'active') {
      res.status(401).json({ error: 'UNKNOWN_DEVICE' });
      return;
    }
    const device = deviceSnap.data()!;
    if (!verifyDeviceKey(input.rawKey, devicePepper.value(), device.keyHash as string)) {
      res.status(401).json({ error: 'INVALID_DEVICE_KEY' });
      return;
    }

    if (input.clientEventId && (await gateEventWithClientIdExists(input.clientEventId))) {
      res.status(200).json({ matched: true, deduped: true });
      return;
    }

    const lotId = device.lotId as string;
    const targetStatus = input.direction === 'in' ? 'CONFIRMED' : 'CHECKED_IN';
    const bookingSnap = await findActiveBookingByPlate(lotId, input.plate, targetStatus);
    if (bookingSnap.empty) {
      res.status(200).json({ matched: false });
      return;
    }
    const bookingDoc = bookingSnap.docs[0]!;

    const result =
      input.direction === 'in'
        ? await checkInBooking(bookingDoc.id)
        : await checkOutBooking(bookingDoc.id, 0);
    if ('error' in result) {
      res.status(200).json({ matched: false, error: result.error });
      return;
    }

    await recordGateEvent({
      lotId,
      bookingId: bookingDoc.id,
      plate: input.plate,
      direction: input.direction,
      source: 'anpr',
      actorUid: null,
      deviceId: input.deviceId,
      clientEventId: input.clientEventId ?? null,
      occurredAt: input.occurredAt ?? new Date().toISOString(),
    });
    res.status(200).json({ matched: true, bookingId: bookingDoc.id, status: result.status });
  },
);
