import { createHmac } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { startOnboarding } from '../../src/api/partner/onboarding';
import { createLot, setPricing, submitLotForReview } from '../../src/api/partner/lots';
import { reviewLot, reviewPartner } from '../../src/api/admin/review';
import { getQuote } from '../../src/api/driver/search';
import { cancelBooking, confirmPayment, createBooking } from '../../src/api/driver/booking';
import { getPass } from '../../src/api/driver/pass';
import { checkIn, checkOut } from '../../src/api/attendant/gates';

initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? 'demo-nillu' });

function callableRequest(data: unknown, uid: string, token: Record<string, unknown> = {}) {
  return {
    data,
    auth: { uid, token: { role: 'driver', ...token } },
    rawRequest: {} as never,
  } as never;
}

function paymentSignature(orderId: string, paymentId: string): string {
  return createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!).update(`${orderId}|${paymentId}`).digest('hex');
}

async function setUpLiveLot(suffix: string) {
  const ownerUid = `partner-owner-${suffix}`;
  await getAuth().createUser({ uid: ownerUid, phoneNumber: `+9198765${suffix}` });
  const { partnerId } = await startOnboarding.run(
    callableRequest(
      { legalName: `Booking Test Mall ${suffix}`, sector: 'mall', contact: { name: 'Owner', phone: '+919876500000' } },
      ownerUid,
    ),
  );
  const { lotId } = await createLot.run(
    callableRequest(
      {
        partnerId,
        name: `Booking Test Lot ${suffix}`,
        address: '1 Test Street, Bengaluru',
        geo: { lat: 12.9757, lng: 77.6058 },
        sector: 'mall',
        capacity: { car: 50, bike: 20 },
        hours: { open: '00:00', close: '23:59' },
        gateMode: 'manual',
      },
      ownerUid,
      { role: 'partner', pids: [partnerId] },
    ),
  );
  await setPricing.run(
    callableRequest(
      {
        lotId,
        rules: [
          { vehicleType: 'car', slab: { firstBlockMinutes: 30, firstBlockPaise: 5000, perHourPaise: 3000, dailyCapPaise: 50_000 } },
        ],
      },
      ownerUid,
      { role: 'partner', pids: [partnerId] },
    ),
  );
  await submitLotForReview.run(callableRequest({ lotId }, ownerUid, { role: 'partner', pids: [partnerId] }));

  const adminUid = `admin-${suffix}`;
  await reviewPartner.run(callableRequest({ partnerId, decision: 'approve' }, adminUid, { role: 'admin', scopes: ['ops'] }));
  await reviewLot.run(callableRequest({ lotId, decision: 'approve' }, adminUid, { role: 'admin', scopes: ['ops'] }));

  return { partnerId, lotId };
}

describe('booking lifecycle: search/quote through check-in and check-out', () => {
  it('confirms, checks in and checks out a booking, issuing and re-reading a pass', async () => {
    const { lotId } = await setUpLiveLot(`ci-${Date.now()}`);
    const driverUid = `driver-${Date.now()}`;
    await getAuth().createUser({ uid: driverUid, phoneNumber: '+919876511111' });

    const startAt = new Date(Date.now() + 2 * 60_000).toISOString();
    const endAt = new Date(Date.now() + 62 * 60_000).toISOString();
    const quote = await getQuote.run(callableRequest({ lotId, vehicleType: 'car', startAt, endAt }, driverUid));

    const { bookingId, razorpayOrderId } = await createBooking.run(
      callableRequest({ quote, idempotencyKey: 'integration-test-key-ci-1' }, driverUid),
    );

    const razorpayPaymentId = 'pay_test_ci_1';
    await confirmPayment.run(
      callableRequest(
        { bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature: paymentSignature(razorpayOrderId, razorpayPaymentId) },
        driverUid,
      ),
    );

    const bookingSnap = await getFirestore().collection('bookings').doc(bookingId).get();
    expect(bookingSnap.data()?.status).toBe('CONFIRMED');

    const pass = await getPass.run(callableRequest({ bookingId }, driverUid));
    expect(pass.status).toBe('active');
    expect(pass.token.length).toBeGreaterThan(0);

    const attendantUid = `attendant-${Date.now()}`;
    const checkInResult = await checkIn.run(
      callableRequest({ bookingId, clientEventId: 'ci-event-1' }, attendantUid, { role: 'attendant', lots: [lotId] }),
    );
    expect(checkInResult.status).toBe('CHECKED_IN');

    const checkOutResult = await checkOut.run(
      callableRequest({ bookingId, clientEventId: 'ci-event-2' }, attendantUid, { role: 'attendant', lots: [lotId] }),
    );
    expect(checkOutResult.status).toBe('COMPLETED');
    expect(checkOutResult.overstayDuesPaise).toBe(0);
  });

  it('refunds in full when a confirmed booking is cancelled well before its start', async () => {
    const { lotId } = await setUpLiveLot(`cx-${Date.now()}`);
    const driverUid = `driver-${Date.now()}`;
    await getAuth().createUser({ uid: driverUid, phoneNumber: '+919876522222' });

    const startAt = new Date(Date.now() + 3 * 60 * 60_000).toISOString();
    const endAt = new Date(Date.now() + 4 * 60 * 60_000).toISOString();
    const quote = await getQuote.run(callableRequest({ lotId, vehicleType: 'car', startAt, endAt }, driverUid));

    const { bookingId, razorpayOrderId } = await createBooking.run(
      callableRequest({ quote, idempotencyKey: 'integration-test-key-cx-1' }, driverUid),
    );
    const razorpayPaymentId = 'pay_test_cx_1';
    await confirmPayment.run(
      callableRequest(
        { bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature: paymentSignature(razorpayOrderId, razorpayPaymentId) },
        driverUid,
      ),
    );

    const result = await cancelBooking.run(callableRequest({ bookingId, reason: 'change of plans' }, driverUid));
    expect(result.status).toBe('CANCELLED');
    expect(result.refundPaise).toBe(quote.breakdown.totalPaise);
  });
});
