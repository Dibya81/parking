import { driverSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { notFound, forbidden } from '../../core/errors';
import { getBookingDoc } from '../../repositories/bookings';
import { getPassByBookingId } from '../../repositories/passes';

export const getPass = defineCallable(driverSchemas.getPassSchema, async (data, request) => {
  const uid = request.auth!.uid;
  const bookingSnap = await getBookingDoc(data.bookingId);
  if (!bookingSnap.exists) throw notFound('Booking');
  if (bookingSnap.data()!.driverUid !== uid)
    throw forbidden('This booking belongs to someone else');

  const passSnap = await getPassByBookingId(data.bookingId);
  if (passSnap.empty) throw notFound('Pass');
  const passDoc = passSnap.docs[0]!;
  const pass = passDoc.data();
  return {
    passId: passDoc.id,
    token: pass.token as string,
    status: pass.status as string,
    validFrom: pass.validFrom as string,
    validTo: pass.validTo as string,
  };
});
