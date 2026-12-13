import {
  FieldValue,
  getFirestore,
  Timestamp,
  type DocumentSnapshot,
} from 'firebase-admin/firestore';
import type {
  BookingStatus,
  PriceBreakdown,
  RefundReason,
  VehicleType,
} from '../../../shared/types';
import { canTransitionBooking } from '../domain/bookings/status';
import {
  cancellationRefundBps,
  computeRefundPaise,
  type CancellationPolicy,
} from '../domain/bookings/cancellation';
import {
  buildOverstayDuesEntry,
  buildPaymentCapturedEntry,
  buildRefundEntry,
} from '../domain/ledger/entries';
import { slotSpansForRange } from '../domain/inventory/slots';
import { applyBps } from '../core/utils/money';
import { readIdempotencyResult, writeIdempotencyResult } from './idempotency';
import { releaseInventory, tryHoldInventory } from './inventory';
import { writeLedgerEntry } from './ledger';
import { adjustPartnerPayableBalance } from './partners';
import { paymentAlreadyRecorded, recordPayment } from './payments';
import { createRefundDoc } from './refunds';

function convenienceFeeOf(breakdown: PriceBreakdown): number {
  return breakdown.lines.find((l) => l.label === 'Convenience fee')?.amountPaise ?? 0;
}

const bookingsCol = () => getFirestore().collection('bookings');

export async function getBookingDoc(bookingId: string): Promise<DocumentSnapshot> {
  return bookingsCol().doc(bookingId).get();
}

export async function updateBookingDoc(
  bookingId: string,
  fields: Record<string, unknown>,
): Promise<void> {
  await bookingsCol().doc(bookingId).set(fields, { merge: true });
}

export interface CreateHeldBookingInput {
  idempotencyKey: string;
  driverUid: string;
  lotId: string;
  partnerId: string;
  vehicleType: VehicleType;
  startAt: string;
  endAt: string;
  vehicleId?: string;
  plate?: string;
  quoteId: string;
  breakdown: PriceBreakdown;
  capacity: number;
  holdMinutes: number;
}

export type CreateHeldBookingResult =
  { bookingId: string; status: 'HELD' } | { error: 'NOT_AVAILABLE' };

/**
 * Non-negotiable rules: every booking/inventory change happens inside one
 * Firestore transaction, and every creating endpoint is idempotent. Both
 * are enforced here, together, so a retried request can never double-book.
 */
export async function createHeldBooking(
  input: CreateHeldBookingInput,
): Promise<CreateHeldBookingResult> {
  const db = getFirestore();
  const ref = bookingsCol().doc();
  const spans = slotSpansForRange(new Date(input.startAt), new Date(input.endAt));

  return db.runTransaction<CreateHeldBookingResult>(async (tx) => {
    const cached = await readIdempotencyResult<CreateHeldBookingResult>(tx, input.idempotencyKey);
    if (cached) return cached;

    const held = await tryHoldInventory(tx, input.lotId, input.vehicleType, spans, input.capacity);
    if (!held) {
      const result: CreateHeldBookingResult = { error: 'NOT_AVAILABLE' };
      writeIdempotencyResult(tx, input.idempotencyKey, result);
      return result;
    }

    const holdExpiresAt = Timestamp.fromMillis(Date.now() + input.holdMinutes * 60_000);
    tx.set(ref, {
      driverUid: input.driverUid,
      lotId: input.lotId,
      partnerId: input.partnerId,
      vehicleType: input.vehicleType,
      startAt: input.startAt,
      endAt: input.endAt,
      vehicleId: input.vehicleId ?? null,
      plate: input.plate ?? null,
      quoteId: input.quoteId,
      breakdown: input.breakdown,
      status: 'HELD' satisfies BookingStatus,
      holdExpiresAt,
      createdAt: FieldValue.serverTimestamp(),
    });

    const result: CreateHeldBookingResult = { bookingId: ref.id, status: 'HELD' };
    writeIdempotencyResult(tx, input.idempotencyKey, result);
    return result;
  });
}

export type ConfirmBookingResult =
  | { status: 'CONFIRMED'; alreadyConfirmed: boolean }
  | { error: 'INVALID_STATE_TRANSITION' | 'NOT_FOUND' };

/**
 * Non-negotiable rule: treat payment.captured as the source of truth, and
 * every webhook/confirm handler must be idempotent. The dedupe check is on
 * the Razorpay payment id itself (globally unique) rather than on booking
 * status, because confirmPayment and the webhook can race each other --
 * whichever lands first in Firestore wins, and the other is a no-op.
 * Writes the booking status, the payment record and the double-entry
 * ledger entry together in one transaction.
 */
export async function confirmBooking(
  bookingId: string,
  payment: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    amountPaise: number;
    source: 'confirmPayment' | 'webhook';
  },
  commissionBps: number,
): Promise<ConfirmBookingResult> {
  const db = getFirestore();
  return db.runTransaction<ConfirmBookingResult>(async (tx) => {
    const ref = bookingsCol().doc(bookingId);
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: 'NOT_FOUND' };
    const data = snap.data()!;
    const current = data.status as BookingStatus;

    if (await paymentAlreadyRecorded(tx, payment.razorpayPaymentId)) {
      return { status: 'CONFIRMED', alreadyConfirmed: true };
    }
    if (current !== 'CONFIRMED' && !canTransitionBooking(current, 'CONFIRMED')) {
      return { error: 'INVALID_STATE_TRANSITION' };
    }

    tx.set(
      ref,
      {
        status: 'CONFIRMED' satisfies BookingStatus,
        razorpayOrderId: payment.razorpayOrderId,
        razorpayPaymentId: payment.razorpayPaymentId,
        confirmedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    recordPayment(tx, payment.razorpayPaymentId, {
      bookingId,
      razorpayOrderId: payment.razorpayOrderId,
      amountPaise: payment.amountPaise,
      source: payment.source,
    });

    const breakdown = data.breakdown as PriceBreakdown;
    const convenienceFeePaise = convenienceFeeOf(breakdown);
    const parkingChargePaise = breakdown.totalPaise - convenienceFeePaise;
    const partnerId = data.partnerId as string;
    writeLedgerEntry(
      tx,
      buildPaymentCapturedEntry({
        bookingId,
        partnerId,
        parkingChargePaise,
        convenienceFeePaise,
        commissionBps,
      }),
    );
    adjustPartnerPayableBalance(
      tx,
      partnerId,
      parkingChargePaise - applyBps(parkingChargePaise, commissionBps),
    );

    return { status: 'CONFIRMED', alreadyConfirmed: false };
  });
}

export type ReleaseBookingResult =
  { status: BookingStatus } | { error: 'INVALID_STATE_TRANSITION' | 'NOT_FOUND' };

/**
 * Moves a booking to a terminal "inventory released" state (EXPIRED,
 * CANCELLED or NO_SHOW), releasing its held inventory in the same
 * transaction. Idempotent: calling it again on an already-terminal
 * booking returns the current status rather than erroring.
 */
export async function releaseBooking(
  bookingId: string,
  toStatus: 'EXPIRED' | 'CANCELLED' | 'NO_SHOW',
  extraFields: Record<string, unknown> = {},
): Promise<ReleaseBookingResult> {
  const db = getFirestore();
  return db.runTransaction<ReleaseBookingResult>(async (tx) => {
    const ref = bookingsCol().doc(bookingId);
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: 'NOT_FOUND' };

    const data = snap.data()!;
    const current = data.status as BookingStatus;
    if (current === toStatus) return { status: current };
    if (!canTransitionBooking(current, toStatus)) {
      return { error: 'INVALID_STATE_TRANSITION' };
    }

    const spans = slotSpansForRange(
      new Date(data.startAt as string),
      new Date(data.endAt as string),
    );
    await releaseInventory(tx, data.lotId as string, data.vehicleType as VehicleType, spans);

    tx.set(
      ref,
      {
        status: toStatus,
        ...extraFields,
        [`${toStatus.toLowerCase()}At`]: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return { status: toStatus };
  });
}

export type CheckInBookingResult =
  { status: BookingStatus } | { error: 'INVALID_STATE_TRANSITION' | 'NOT_FOUND' };

export async function checkInBooking(bookingId: string): Promise<CheckInBookingResult> {
  const db = getFirestore();
  return db.runTransaction<CheckInBookingResult>(async (tx) => {
    const ref = bookingsCol().doc(bookingId);
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: 'NOT_FOUND' };
    const current = snap.data()!.status as BookingStatus;
    if (current === 'CHECKED_IN') return { status: current };
    if (!canTransitionBooking(current, 'CHECKED_IN')) return { error: 'INVALID_STATE_TRANSITION' };

    tx.set(
      ref,
      { status: 'CHECKED_IN' satisfies BookingStatus, checkedInAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
    return { status: 'CHECKED_IN' };
  });
}

export type CheckOutBookingResult =
  | { status: BookingStatus; overstayDuesPaise: number }
  | { error: 'INVALID_STATE_TRANSITION' | 'NOT_FOUND' };

/**
 * Checks a booking out and completes it in one step -- nothing else is
 * pending once a driver has left (payout settlement happens later, on
 * the ledger balance, not on booking state). Inventory for the booking's
 * full original span is released now; an early checkout does not free
 * the remaining future slots any sooner (a documented simplification).
 */
export async function checkOutBooking(
  bookingId: string,
  overstayDuesPaise: number,
): Promise<CheckOutBookingResult> {
  const db = getFirestore();
  return db.runTransaction<CheckOutBookingResult>(async (tx) => {
    const ref = bookingsCol().doc(bookingId);
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: 'NOT_FOUND' };
    const data = snap.data()!;
    const current = data.status as BookingStatus;
    if (current === 'COMPLETED')
      return {
        status: current,
        overstayDuesPaise: (data.overstayDuesPaise as number | undefined) ?? 0,
      };
    if (
      !canTransitionBooking(current, 'CHECKED_OUT') ||
      !canTransitionBooking('CHECKED_OUT', 'COMPLETED')
    ) {
      return { error: 'INVALID_STATE_TRANSITION' };
    }

    const spans = slotSpansForRange(
      new Date(data.startAt as string),
      new Date(data.endAt as string),
    );
    await releaseInventory(tx, data.lotId as string, data.vehicleType as VehicleType, spans);

    if (overstayDuesPaise > 0) {
      writeLedgerEntry(
        tx,
        buildOverstayDuesEntry({
          bookingId,
          driverUid: data.driverUid as string,
          duesPaise: overstayDuesPaise,
        }),
      );
    }

    tx.set(
      ref,
      {
        status: 'COMPLETED' satisfies BookingStatus,
        checkedOutAt: FieldValue.serverTimestamp(),
        completedAt: FieldValue.serverTimestamp(),
        overstayDuesPaise,
      },
      { merge: true },
    );
    return { status: 'COMPLETED', overstayDuesPaise };
  });
}

/** Attendant check-in/out by plate: the newest CONFIRMED or CHECKED_IN booking at this lot for this plate. */
export async function findActiveBookingByPlate(
  lotId: string,
  plate: string,
  status: BookingStatus,
) {
  return bookingsCol()
    .where('lotId', '==', lotId)
    .where('plate', '==', plate)
    .where('status', '==', status)
    .orderBy('createdAt', 'desc')
    .limit(1)
    .get();
}

export async function listBookingsForDriver(driverUid: string) {
  return bookingsCol().where('driverUid', '==', driverUid).get();
}

export async function listBookingsForPartnerInMonth(
  partnerId: string,
  monthStart: Date,
  monthEnd: Date,
) {
  return bookingsCol()
    .where('partnerId', '==', partnerId)
    .where('createdAt', '>=', Timestamp.fromDate(monthStart))
    .where('createdAt', '<', Timestamp.fromDate(monthEnd))
    .get();
}

export async function getBookingByRazorpayOrderId(razorpayOrderId: string) {
  return bookingsCol().where('razorpayOrderId', '==', razorpayOrderId).limit(1).get();
}

export async function listExpiredHeldBookings(now: Date, limit = 100) {
  return bookingsCol()
    .where('status', '==', 'HELD')
    .where('holdExpiresAt', '<=', Timestamp.fromDate(now))
    .limit(limit)
    .get();
}

export type CancelBookingResult =
  | {
      status: 'CANCELLED';
      refund?: { refundId: string; amountPaise: number; razorpayPaymentId: string };
    }
  | { error: 'INVALID_STATE_TRANSITION' | 'NOT_FOUND' };

/**
 * Section 14 cancellation policy: a HELD booking was never paid for, so
 * cancelling it only releases inventory. A CONFIRMED booking computes a
 * refund per the policy (or 100% if partner-caused) and writes both a
 * refund record and a reversing ledger entry in the same transaction as
 * the status change and inventory release. The actual gateway refund call
 * happens afterwards (it cannot safely live inside a retryable
 * transaction) -- see markRefundProcessed.
 */
export async function cancelBooking(
  bookingId: string,
  input: {
    now: Date;
    partnerCaused: boolean;
    reason?: string;
    cancellationPolicy: CancellationPolicy;
    commissionBps: number;
  },
): Promise<CancelBookingResult> {
  const db = getFirestore();
  return db.runTransaction<CancelBookingResult>(async (tx) => {
    const ref = bookingsCol().doc(bookingId);
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: 'NOT_FOUND' };

    const data = snap.data()!;
    const current = data.status as BookingStatus;
    if (current === 'CANCELLED') return { status: 'CANCELLED' };
    if (!canTransitionBooking(current, 'CANCELLED')) {
      return { error: 'INVALID_STATE_TRANSITION' };
    }

    const spans = slotSpansForRange(
      new Date(data.startAt as string),
      new Date(data.endAt as string),
    );
    await releaseInventory(tx, data.lotId as string, data.vehicleType as VehicleType, spans);

    let refund: { refundId: string; amountPaise: number; razorpayPaymentId: string } | undefined;
    if (current === 'CONFIRMED') {
      const breakdown = data.breakdown as PriceBreakdown;
      const convenienceFeePaise = convenienceFeeOf(breakdown);
      const parkingChargePaise = breakdown.totalPaise - convenienceFeePaise;
      const refundBps = cancellationRefundBps(
        input.cancellationPolicy,
        input.now,
        new Date(data.startAt as string),
        input.partnerCaused,
      );
      const refundPaise = computeRefundPaise(parkingChargePaise, convenienceFeePaise, refundBps);
      if (refundPaise > 0) {
        const refundRef = createRefundDoc(tx, {
          bookingId,
          amountPaise: refundPaise,
          reason: input.partnerCaused ? 'partner_cancel' : 'driver_cancel',
        });
        writeLedgerEntry(
          tx,
          buildRefundEntry({
            bookingId,
            partnerId: data.partnerId as string,
            refundPaise,
            parkingChargePaise,
            convenienceFeePaise,
            commissionBps: input.commissionBps,
          }),
        );
        refund = {
          refundId: refundRef.id,
          amountPaise: refundPaise,
          razorpayPaymentId: data.razorpayPaymentId as string,
        };
        const feeRefund = Math.min(refundPaise, convenienceFeePaise);
        const parkingRefund = refundPaise - feeRefund;
        const partnerShare = parkingRefund - applyBps(parkingRefund, input.commissionBps);
        adjustPartnerPayableBalance(tx, data.partnerId as string, -partnerShare);
      }
    }

    tx.set(
      ref,
      {
        status: 'CANCELLED' satisfies BookingStatus,
        cancelReason: input.reason ?? null,
        cancelledAt: FieldValue.serverTimestamp(),
        refundPaise: refund?.amountPaise ?? 0,
      },
      { merge: true },
    );
    return { status: 'CANCELLED', refund };
  });
}

export type RequestExtensionResult =
  | { additionalPaise: number }
  | { error: 'INVALID_STATE_TRANSITION' | 'NOT_FOUND' | 'NOT_AVAILABLE' | 'NOT_AFTER_CURRENT_END' };

/**
 * Holds the extra inventory for a booking extension and records the extra
 * amount owed on the booking as `pendingExtension`. The Razorpay order for
 * that amount is created afterwards (outside this transaction, same
 * reasoning as cancelBooking) and attached with attachExtensionOrder.
 */
export async function requestBookingExtension(
  bookingId: string,
  newEndAt: string,
  additionalParkingChargePaise: number,
  capacity: number,
): Promise<RequestExtensionResult> {
  const db = getFirestore();
  return db.runTransaction<RequestExtensionResult>(async (tx) => {
    const ref = bookingsCol().doc(bookingId);
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: 'NOT_FOUND' };
    const data = snap.data()!;
    const current = data.status as BookingStatus;
    if (current !== 'CONFIRMED' && current !== 'CHECKED_IN') {
      return { error: 'INVALID_STATE_TRANSITION' };
    }
    const oldEndAt = new Date(data.endAt as string);
    const newEnd = new Date(newEndAt);
    if (newEnd.getTime() <= oldEndAt.getTime()) return { error: 'NOT_AFTER_CURRENT_END' };

    const extraSpans = slotSpansForRange(oldEndAt, newEnd);
    const held = await tryHoldInventory(
      tx,
      data.lotId as string,
      data.vehicleType as VehicleType,
      extraSpans,
      capacity,
    );
    if (!held) return { error: 'NOT_AVAILABLE' };

    tx.set(
      ref,
      {
        pendingExtension: {
          newEndAt,
          additionalPaise: additionalParkingChargePaise,
          razorpayOrderId: null,
        },
      },
      { merge: true },
    );
    return { additionalPaise: additionalParkingChargePaise };
  });
}

export async function attachExtensionOrder(
  bookingId: string,
  razorpayOrderId: string,
): Promise<void> {
  await bookingsCol()
    .doc(bookingId)
    .set(
      { pendingExtension: { razorpayOrderId } },
      { mergeFields: ['pendingExtension.razorpayOrderId'] },
    );
}

export type ConfirmExtensionResult =
  | { status: 'extended'; alreadyConfirmed: boolean }
  | { error: 'NOT_FOUND' | 'NO_PENDING_EXTENSION' | 'ORDER_MISMATCH' };

export async function confirmBookingExtension(
  bookingId: string,
  payment: { razorpayOrderId: string; razorpayPaymentId: string },
  commissionBps: number,
): Promise<ConfirmExtensionResult> {
  const db = getFirestore();
  return db.runTransaction<ConfirmExtensionResult>(async (tx) => {
    const ref = bookingsCol().doc(bookingId);
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: 'NOT_FOUND' };
    const data = snap.data()!;

    if (await paymentAlreadyRecorded(tx, payment.razorpayPaymentId)) {
      return { status: 'extended', alreadyConfirmed: true };
    }
    const pending = data.pendingExtension as
      { newEndAt: string; additionalPaise: number; razorpayOrderId: string } | undefined;
    if (!pending) return { error: 'NO_PENDING_EXTENSION' };
    if (pending.razorpayOrderId !== payment.razorpayOrderId) return { error: 'ORDER_MISMATCH' };

    const breakdown = data.breakdown as PriceBreakdown;
    const updatedBreakdown: PriceBreakdown = {
      lines: [...breakdown.lines, { label: 'Extension', amountPaise: pending.additionalPaise }],
      totalPaise: breakdown.totalPaise + pending.additionalPaise,
    };

    tx.set(
      ref,
      {
        endAt: pending.newEndAt,
        breakdown: updatedBreakdown,
        pendingExtension: FieldValue.delete(),
      },
      { merge: true },
    );
    recordPayment(tx, payment.razorpayPaymentId, {
      bookingId,
      razorpayOrderId: payment.razorpayOrderId,
      amountPaise: pending.additionalPaise,
      source: 'confirmPayment',
    });
    writeLedgerEntry(
      tx,
      buildPaymentCapturedEntry({
        bookingId,
        partnerId: data.partnerId as string,
        parkingChargePaise: pending.additionalPaise,
        convenienceFeePaise: 0,
        commissionBps,
      }),
    );
    adjustPartnerPayableBalance(
      tx,
      data.partnerId as string,
      pending.additionalPaise - applyBps(pending.additionalPaise, commissionBps),
    );
    return { status: 'extended', alreadyConfirmed: false };
  });
}

export type ManualRefundResult =
  | { refundId: string; amountPaise: number; razorpayPaymentId: string }
  | { error: 'NOT_FOUND' | 'AMOUNT_EXCEEDS_BOOKING_TOTAL' };

/**
 * Section 10: an admin/support-initiated refund for a disputed or
 * support-escalated booking -- a fixed amount the admin chooses, not the
 * cancellation policy's computed share, and it does not touch the
 * booking's own status (the booking may still be COMPLETED; this only
 * ever moves money). Reuses buildRefundEntry's fee-first split, same as
 * a regular cancellation refund.
 */
export async function issueManualRefund(
  bookingId: string,
  amountPaise: number,
  reason: RefundReason,
  commissionBps: number,
): Promise<ManualRefundResult> {
  const db = getFirestore();
  return db.runTransaction<ManualRefundResult>(async (tx) => {
    const ref = bookingsCol().doc(bookingId);
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: 'NOT_FOUND' };
    const data = snap.data()!;
    const breakdown = data.breakdown as PriceBreakdown;
    if (amountPaise > breakdown.totalPaise) return { error: 'AMOUNT_EXCEEDS_BOOKING_TOTAL' };

    const convenienceFeePaise = convenienceFeeOf(breakdown);
    const parkingChargePaise = breakdown.totalPaise - convenienceFeePaise;
    const partnerId = data.partnerId as string;
    const refundRef = createRefundDoc(tx, { bookingId, amountPaise, reason });
    writeLedgerEntry(
      tx,
      buildRefundEntry({
        bookingId,
        partnerId,
        refundPaise: amountPaise,
        parkingChargePaise,
        convenienceFeePaise,
        commissionBps,
      }),
    );

    const feeRefund = Math.min(amountPaise, convenienceFeePaise);
    const parkingRefund = amountPaise - feeRefund;
    const partnerShare = parkingRefund - applyBps(parkingRefund, commissionBps);
    adjustPartnerPayableBalance(tx, partnerId, -partnerShare);

    return {
      refundId: refundRef.id,
      amountPaise,
      razorpayPaymentId: data.razorpayPaymentId as string,
    };
  });
}
