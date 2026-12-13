import { driverSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { forbidden, notFound } from '../../core/errors';
import { getBookingDoc, updateBookingDoc } from '../../repositories/bookings';
import { createDisputeDoc } from '../../repositories/disputes';

export const raiseDispute = defineCallable(driverSchemas.raiseDisputeSchema, async (data, request) => {
  const uid = request.auth!.uid;
  const bookingSnap = await getBookingDoc(data.bookingId);
  if (!bookingSnap.exists) throw notFound('Booking');
  if (bookingSnap.data()?.driverUid !== uid) throw forbidden('This booking belongs to someone else');

  const disputeId = await createDisputeDoc({
    bookingId: data.bookingId,
    driverUid: uid,
    type: data.type,
    message: data.message,
  });
  return { disputeId, status: 'open' as const };
});

export const rateBooking = defineCallable(driverSchemas.rateBookingSchema, async (data, request) => {
  const uid = request.auth!.uid;
  const bookingSnap = await getBookingDoc(data.bookingId);
  if (!bookingSnap.exists) throw notFound('Booking');
  if (bookingSnap.data()?.driverUid !== uid) throw forbidden('This booking belongs to someone else');

  await updateBookingDoc(data.bookingId, { rating: { stars: data.stars, text: data.text ?? null } });
  return { bookingId: data.bookingId };
});
