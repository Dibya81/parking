import { driverSchemas } from '../../../../shared/schemas';
import type { PriceBreakdown } from '../../../../shared/types';
import { defineCallable } from '../../core/validation/callable';
import { NilluError, ERROR_CODES, notFound, forbidden } from '../../core/errors';
import {
  passSigningPrivateKey,
  policyDefaults,
  quoteSigningSecret,
  razorpayKeyId,
  razorpayKeySecret,
} from '../../config';
import { bookableCapacity } from '../../domain/inventory/slots';
import { computeParkingChargePaise } from '../../domain/pricing/computePrice';
import { selectApplicableSlab } from '../../domain/pricing/selectSlab';
import { toPricingRules } from './search';
import { verifyQuoteSignature, type QuotePayload } from '../../domain/quotes/sign';
import { verifyRazorpayPaymentSignature } from '../../domain/payments/razorpaySignature';
import { getLotDoc, getLotPricing } from '../../repositories/lots';
import { getPartnerDoc } from '../../repositories/partners';
import {
  attachExtensionOrder,
  cancelBooking as cancelBookingRepo,
  confirmBooking,
  confirmBookingExtension,
  createHeldBooking,
  getBookingDoc,
  requestBookingExtension,
  updateBookingDoc,
} from '../../repositories/bookings';
import { issuePassForBooking } from '../../repositories/passes';
import { markRefundFailed, markRefundProcessed } from '../../repositories/refunds';
import { createRazorpayOrder, createRazorpayRefund } from '../../services/razorpay/client';
import { enforceRateLimit } from '../../core/security/rateLimit';

function quotePayloadOf(quote: QuotePayload & { signature: string }): QuotePayload {
  return {
    quoteId: quote.quoteId,
    lotId: quote.lotId,
    vehicleType: quote.vehicleType,
    startAt: quote.startAt,
    endAt: quote.endAt,
    breakdown: quote.breakdown,
    expiresAt: quote.expiresAt,
  };
}

export const createBooking = defineCallable(
  driverSchemas.createBookingSchema,
  async (data, request) => {
    const uid = request.auth!.uid;
    const { quote } = data;

    // Section 10: holding inventory is cheap to spam (no payment yet); cap it per driver.
    await enforceRateLimit(uid, 'createBooking', 20, 600);

    if (Date.parse(quote.expiresAt) < Date.now()) {
      throw new NilluError(
        ERROR_CODES.QUOTE_EXPIRED,
        'This quote has expired, please get a new one',
      );
    }
    const signatureValid = verifyQuoteSignature(
      quotePayloadOf(quote),
      quote.signature,
      quoteSigningSecret.value(),
    );
    if (!signatureValid) {
      throw new NilluError(ERROR_CODES.SIGNATURE_INVALID, 'Quote signature is invalid');
    }

    const lotSnap = await getLotDoc(quote.lotId);
    if (!lotSnap.exists || lotSnap.data()?.status !== 'live') throw notFound('Lot');
    const lot = lotSnap.data()!;
    const capacity = bookableCapacity(
      (lot.capacity as Record<string, number>)[quote.vehicleType] ?? 0,
      lot.bookableShareBps as number,
    );

    const result = await createHeldBooking({
      idempotencyKey: data.idempotencyKey,
      driverUid: uid,
      lotId: quote.lotId,
      partnerId: lot.partnerId as string,
      vehicleType: quote.vehicleType,
      startAt: quote.startAt,
      endAt: quote.endAt,
      vehicleId: data.vehicleId,
      plate: data.plate,
      quoteId: quote.quoteId,
      breakdown: quote.breakdown,
      capacity,
      holdMinutes: policyDefaults.holdMinutes,
    });
    if ('error' in result) {
      throw new NilluError(ERROR_CODES.NOT_AVAILABLE, 'No space available for the requested time');
    }

    const bookingSnap = await getBookingDoc(result.bookingId);
    let razorpayOrderId = bookingSnap.data()?.razorpayOrderId as string | undefined;
    let amountPaise = quote.breakdown.totalPaise;
    if (!razorpayOrderId) {
      const order = await createRazorpayOrder(
        razorpayKeyId.value(),
        razorpayKeySecret.value(),
        quote.breakdown.totalPaise,
        result.bookingId,
      );
      razorpayOrderId = order.orderId;
      amountPaise = order.amountPaise;
      await updateBookingDoc(result.bookingId, { razorpayOrderId });
    }

    return {
      bookingId: result.bookingId,
      status: 'HELD' as const,
      razorpayOrderId,
      razorpayKeyId: razorpayKeyId.value(),
      amountPaise,
    };
  },
  { secrets: [quoteSigningSecret, razorpayKeyId, razorpayKeySecret] },
);

export const confirmPayment = defineCallable(
  driverSchemas.confirmPaymentSchema,
  async (data, request) => {
    const uid = request.auth!.uid;
    const bookingSnap = await getBookingDoc(data.bookingId);
    if (!bookingSnap.exists) throw notFound('Booking');
    const booking = bookingSnap.data()!;
    if (booking.driverUid !== uid) throw forbidden('This booking belongs to someone else');
    if (booking.razorpayOrderId !== data.razorpayOrderId) {
      throw new NilluError(ERROR_CODES.PAYMENT_MISMATCH, 'Order id does not match this booking');
    }

    const signatureValid = verifyRazorpayPaymentSignature(
      data.razorpayOrderId,
      data.razorpayPaymentId,
      data.razorpaySignature,
      razorpayKeySecret.value(),
    );
    if (!signatureValid)
      throw new NilluError(ERROR_CODES.SIGNATURE_INVALID, 'Payment signature is invalid');

    const partnerSnap = await getPartnerDoc(booking.partnerId as string);
    const commissionBps =
      (partnerSnap.data()?.commissionBps as number | undefined) ?? policyDefaults.commissionBps;
    const breakdown = booking.breakdown as PriceBreakdown;

    const result = await confirmBooking(
      data.bookingId,
      {
        razorpayOrderId: data.razorpayOrderId,
        razorpayPaymentId: data.razorpayPaymentId,
        amountPaise: breakdown.totalPaise,
        source: 'confirmPayment',
      },
      commissionBps,
    );
    if ('error' in result) {
      throw new NilluError(
        result.error === 'NOT_FOUND' ? ERROR_CODES.NOT_FOUND : ERROR_CODES.INVALID_STATE_TRANSITION,
        'Could not confirm this booking',
      );
    }
    if (!result.alreadyConfirmed) {
      await issuePassForBooking(
        {
          bookingId: data.bookingId,
          lotId: booking.lotId as string,
          driverUid: uid,
          plate: (booking.plate as string | null) ?? null,
          vehicleType: booking.vehicleType as 'car' | 'bike',
          startAt: booking.startAt as string,
          endAt: booking.endAt as string,
        },
        passSigningPrivateKey.value(),
      );
    }
    return { status: result.status };
  },
  { secrets: [razorpayKeySecret, passSigningPrivateKey] },
);

export const cancelBooking = defineCallable(
  driverSchemas.cancelBookingSchema,
  async (data, request) => {
    const uid = request.auth!.uid;
    const bookingSnap = await getBookingDoc(data.bookingId);
    if (!bookingSnap.exists) throw notFound('Booking');
    const booking = bookingSnap.data()!;
    if (booking.driverUid !== uid) throw forbidden('This booking belongs to someone else');

    const partnerSnap = await getPartnerDoc(booking.partnerId as string);
    const commissionBps =
      (partnerSnap.data()?.commissionBps as number | undefined) ?? policyDefaults.commissionBps;

    const result = await cancelBookingRepo(data.bookingId, {
      now: new Date(),
      partnerCaused: false,
      reason: data.reason,
      cancellationPolicy: policyDefaults.cancellation,
      commissionBps,
    });
    if ('error' in result) {
      throw new NilluError(
        result.error === 'NOT_FOUND' ? ERROR_CODES.NOT_FOUND : ERROR_CODES.INVALID_STATE_TRANSITION,
        'Could not cancel this booking',
      );
    }

    if (result.refund) {
      try {
        const gateway = await createRazorpayRefund(
          razorpayKeyId.value(),
          razorpayKeySecret.value(),
          result.refund.razorpayPaymentId,
          result.refund.amountPaise,
        );
        await markRefundProcessed(result.refund.refundId, gateway.refundId);
      } catch (err) {
        await markRefundFailed(
          result.refund.refundId,
          err instanceof Error ? err.message : 'Unknown error',
        );
      }
    }

    return { status: result.status, refundPaise: result.refund?.amountPaise ?? 0 };
  },
  { secrets: [razorpayKeyId, razorpayKeySecret] },
);

export const extendBooking = defineCallable(
  driverSchemas.extendBookingSchema,
  async (data, request) => {
    const uid = request.auth!.uid;
    const bookingSnap = await getBookingDoc(data.bookingId);
    if (!bookingSnap.exists) throw notFound('Booking');
    const booking = bookingSnap.data()!;
    if (booking.driverUid !== uid) throw forbidden('This booking belongs to someone else');

    const lotSnap = await getLotDoc(booking.lotId as string);
    if (!lotSnap.exists) throw notFound('Lot');
    const lot = lotSnap.data()!;
    const capacity = bookableCapacity(
      (lot.capacity as Record<string, number>)[booking.vehicleType as string] ?? 0,
      lot.bookableShareBps as number,
    );

    const pricingSnap = await getLotPricing(booking.lotId as string);
    const rules = toPricingRules(pricingSnap.docs);
    const slab = selectApplicableSlab(
      rules,
      booking.vehicleType as 'car' | 'bike',
      booking.startAt as string,
    );
    if (!slab)
      throw new NilluError(
        ERROR_CODES.NOT_AVAILABLE,
        'No pricing configured for this vehicle type',
      );

    const oldDurationMinutes =
      (Date.parse(booking.endAt as string) - Date.parse(booking.startAt as string)) / 60_000;
    const newDurationMinutes =
      (Date.parse(data.newEndAt) - Date.parse(booking.startAt as string)) / 60_000;
    const additionalPaise =
      computeParkingChargePaise(slab, newDurationMinutes) -
      computeParkingChargePaise(slab, oldDurationMinutes);

    const result = await requestBookingExtension(
      data.bookingId,
      data.newEndAt,
      additionalPaise,
      capacity,
    );
    if ('error' in result) {
      throw new NilluError(
        result.error === 'NOT_AVAILABLE'
          ? ERROR_CODES.NOT_AVAILABLE
          : ERROR_CODES.INVALID_STATE_TRANSITION,
        'Could not extend this booking',
      );
    }

    const order = await createRazorpayOrder(
      razorpayKeyId.value(),
      razorpayKeySecret.value(),
      result.additionalPaise,
      `${data.bookingId}-ext-${Date.now()}`,
    );
    await attachExtensionOrder(data.bookingId, order.orderId);

    return {
      additionalPaise: order.amountPaise,
      razorpayOrderId: order.orderId,
      razorpayKeyId: razorpayKeyId.value(),
    };
  },
  { secrets: [razorpayKeyId, razorpayKeySecret] },
);

export const confirmExtensionPayment = defineCallable(
  driverSchemas.confirmExtensionPaymentSchema,
  async (data, request) => {
    const uid = request.auth!.uid;
    const bookingSnap = await getBookingDoc(data.bookingId);
    if (!bookingSnap.exists) throw notFound('Booking');
    const booking = bookingSnap.data()!;
    if (booking.driverUid !== uid) throw forbidden('This booking belongs to someone else');

    const signatureValid = verifyRazorpayPaymentSignature(
      data.razorpayOrderId,
      data.razorpayPaymentId,
      data.razorpaySignature,
      razorpayKeySecret.value(),
    );
    if (!signatureValid)
      throw new NilluError(ERROR_CODES.SIGNATURE_INVALID, 'Payment signature is invalid');

    const partnerSnap = await getPartnerDoc(booking.partnerId as string);
    const commissionBps =
      (partnerSnap.data()?.commissionBps as number | undefined) ?? policyDefaults.commissionBps;

    const result = await confirmBookingExtension(
      data.bookingId,
      { razorpayOrderId: data.razorpayOrderId, razorpayPaymentId: data.razorpayPaymentId },
      commissionBps,
    );
    if ('error' in result) {
      throw new NilluError(
        ERROR_CODES.INVALID_STATE_TRANSITION,
        'Could not confirm this extension',
      );
    }
    if (!result.alreadyConfirmed) {
      const updatedSnap = await getBookingDoc(data.bookingId);
      const updated = updatedSnap.data()!;
      await issuePassForBooking(
        {
          bookingId: data.bookingId,
          lotId: updated.lotId as string,
          driverUid: uid,
          plate: (updated.plate as string | null) ?? null,
          vehicleType: updated.vehicleType as 'car' | 'bike',
          startAt: updated.startAt as string,
          endAt: updated.endAt as string,
        },
        passSigningPrivateKey.value(),
      );
    }
    return { status: result.status };
  },
  { secrets: [razorpayKeySecret, passSigningPrivateKey] },
);
