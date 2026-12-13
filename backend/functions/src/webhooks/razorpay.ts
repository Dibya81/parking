import { onRequest, type Request } from 'firebase-functions/v2/https';
import type { Response } from 'express';
import { REGION, passSigningPrivateKey, policyDefaults, razorpayWebhookSecret } from '../config';
import { verifyRazorpayWebhookSignature } from '../domain/payments/razorpaySignature';
import { confirmBooking, getBookingByRazorpayOrderId } from '../repositories/bookings';
import { getPartnerDoc } from '../repositories/partners';
import { issuePassForBooking } from '../repositories/passes';

interface RazorpayPaymentCapturedPayload {
  event: string;
  payload?: {
    payment?: {
      entity?: { id: string; order_id: string; amount: number };
    };
  };
}

/**
 * Non-negotiable rules: verify the webhook signature on every call, treat
 * payment.captured as the source of truth, and be idempotent (confirmBooking
 * dedupes on the Razorpay payment id, so a retried webhook delivery -- which
 * Razorpay does on anything but a 2xx -- is always a safe no-op).
 */
export const razorpayWebhook = onRequest(
  { region: REGION, secrets: [razorpayWebhookSecret, passSigningPrivateKey] },
  async (req: Request, res: Response) => {
    const signature = req.get('x-razorpay-signature');
    const rawBody = req.rawBody?.toString('utf8') ?? '';
    if (
      !signature ||
      !verifyRazorpayWebhookSignature(rawBody, signature, razorpayWebhookSecret.value())
    ) {
      res.status(400).send('invalid signature');
      return;
    }

    const event = req.body as RazorpayPaymentCapturedPayload;
    if (event.event !== 'payment.captured') {
      res.status(200).send('ignored');
      return;
    }
    const entity = event.payload?.payment?.entity;
    if (!entity) {
      res.status(200).send('no payment entity');
      return;
    }

    const bookingSnap = await getBookingByRazorpayOrderId(entity.order_id);
    if (bookingSnap.empty) {
      // Nothing to reconcile here yet; log and ack so Razorpay stops retrying.
      console.error(`razorpayWebhook: no booking for order ${entity.order_id}`);
      res.status(200).send('booking not found');
      return;
    }
    const bookingDoc = bookingSnap.docs[0]!;
    const partnerSnap = await getPartnerDoc(bookingDoc.data().partnerId as string);
    const commissionBps =
      (partnerSnap.data()?.commissionBps as number | undefined) ?? policyDefaults.commissionBps;

    const result = await confirmBooking(
      bookingDoc.id,
      {
        razorpayOrderId: entity.order_id,
        razorpayPaymentId: entity.id,
        amountPaise: entity.amount,
        source: 'webhook',
      },
      commissionBps,
    );
    if (!('error' in result) && !result.alreadyConfirmed) {
      const booking = bookingDoc.data();
      await issuePassForBooking(
        {
          bookingId: bookingDoc.id,
          lotId: booking.lotId as string,
          driverUid: booking.driverUid as string,
          plate: (booking.plate as string | null) ?? null,
          vehicleType: booking.vehicleType as 'car' | 'bike',
          startAt: booking.startAt as string,
          endAt: booking.endAt as string,
        },
        passSigningPrivateKey.value(),
      );
    }
    res.status(200).send('ok');
  },
);
