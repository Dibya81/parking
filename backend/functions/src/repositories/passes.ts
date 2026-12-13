import { FieldValue, getFirestore, type DocumentSnapshot } from 'firebase-admin/firestore';
import type { PassStatus, VehicleType } from '../../../shared/types';
import { signPassToken } from '../domain/passes/sign';

const passesCol = () => getFirestore().collection('passes');

export interface CreatePassInput {
  bookingId: string;
  lotId: string;
  driverUid: string;
  plate: string | null;
  vehicleType: VehicleType;
  validFrom: string;
  validTo: string;
  token: string;
}

export async function createPassDoc(input: CreatePassInput): Promise<string> {
  const ref = passesCol().doc();
  await ref.set({
    ...input,
    status: 'active' satisfies PassStatus,
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export async function getPassByBookingId(bookingId: string) {
  return passesCol().where('bookingId', '==', bookingId).limit(1).get();
}

export async function listPassesForDriver(driverUid: string) {
  return passesCol().where('driverUid', '==', driverUid).get();
}

export async function getPassDoc(passId: string): Promise<DocumentSnapshot> {
  return passesCol().doc(passId).get();
}

export async function updatePassValidity(
  passId: string,
  validTo: string,
  token: string,
): Promise<void> {
  await passesCol().doc(passId).set({ validTo, token }, { merge: true });
}

export async function setPassStatus(passId: string, status: PassStatus): Promise<void> {
  await passesCol().doc(passId).set({ status }, { merge: true });
}

/** Issues a fresh pass for a just-confirmed booking, or re-signs the existing one (e.g. after an extension). */
export async function issuePassForBooking(
  booking: {
    bookingId: string;
    lotId: string;
    driverUid: string;
    plate: string | null;
    vehicleType: VehicleType;
    startAt: string;
    endAt: string;
  },
  signingSecretKey: string,
): Promise<string> {
  const existing = await getPassByBookingId(booking.bookingId);
  const passId = existing.empty ? passesCol().doc().id : existing.docs[0]!.id;
  const token = signPassToken(
    {
      passId,
      bookingId: booking.bookingId,
      lotId: booking.lotId,
      plate: booking.plate,
      vehicleType: booking.vehicleType,
      validFrom: booking.startAt,
      validTo: booking.endAt,
    },
    signingSecretKey,
  );

  if (existing.empty) {
    await passesCol()
      .doc(passId)
      .set({
        bookingId: booking.bookingId,
        lotId: booking.lotId,
        driverUid: booking.driverUid,
        plate: booking.plate,
        vehicleType: booking.vehicleType,
        validFrom: booking.startAt,
        validTo: booking.endAt,
        token,
        status: 'active' satisfies PassStatus,
        createdAt: FieldValue.serverTimestamp(),
      });
  } else {
    await updatePassValidity(passId, booking.endAt, token);
  }
  return passId;
}
