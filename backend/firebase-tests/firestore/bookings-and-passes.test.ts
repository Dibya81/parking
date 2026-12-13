import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { makeTestEnv } from './testEnv';

describe('bookings, passes and payouts security rules', () => {
  let testEnv: RulesTestEnvironment;
  const partnerId = 'partner-1';
  const lotId = 'lot-1';
  const driverUid = 'driver-1';
  const bookingId = 'booking-1';
  const passId = 'pass-1';
  const payoutId = 'payout-1';

  beforeAll(async () => {
    testEnv = await makeTestEnv('nillu-rules-bookings-test');
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.doc(`partners/${partnerId}`).set({ legalName: 'Partner One' });
      await db.doc(`partners/${partnerId}/members/partner-owner-1`).set({ role: 'owner' });
      await db.doc(`lots/${lotId}`).set({ partnerId, status: 'live', name: 'Lot One' });
      await db.doc(`bookings/${bookingId}`).set({ driverUid, partnerId, lotId, status: 'CONFIRMED' });
      await db.doc(`passes/${passId}`).set({ driverUid, lotId, bookingId, status: 'active' });
      await db.doc(`payouts/${payoutId}`).set({ partnerId, amountPaise: 1000, status: 'processed' });
    });
  });

  it('the driver who owns a booking can read it; another driver cannot', async () => {
    const owner = testEnv.authenticatedContext(driverUid, { role: 'driver' });
    await assertSucceeds(owner.firestore().doc(`bookings/${bookingId}`).get());

    const other = testEnv.authenticatedContext('driver-2', { role: 'driver' });
    await assertFails(other.firestore().doc(`bookings/${bookingId}`).get());
  });

  it("the lot's partner and admin can also read the booking, and no client can write it", async () => {
    const partner = testEnv.authenticatedContext('partner-owner-1', { role: 'partner', pids: [partnerId] });
    await assertSucceeds(partner.firestore().doc(`bookings/${bookingId}`).get());

    const admin = testEnv.authenticatedContext('admin-1', { role: 'admin', scopes: ['ops'] });
    await assertSucceeds(admin.firestore().doc(`bookings/${bookingId}`).get());

    const owner = testEnv.authenticatedContext(driverUid, { role: 'driver' });
    await assertFails(owner.firestore().doc(`bookings/${bookingId}`).set({ status: 'CANCELLED' }, { merge: true }));
  });

  it('the driver who owns a pass, and the assigned attendant, can read it', async () => {
    const owner = testEnv.authenticatedContext(driverUid, { role: 'driver' });
    await assertSucceeds(owner.firestore().doc(`passes/${passId}`).get());

    const attendant = testEnv.authenticatedContext('attendant-1', { role: 'attendant', lots: [lotId] });
    await assertSucceeds(attendant.firestore().doc(`passes/${passId}`).get());

    const otherAttendant = testEnv.authenticatedContext('attendant-2', { role: 'attendant', lots: ['other-lot'] });
    await assertFails(otherAttendant.firestore().doc(`passes/${passId}`).get());
  });

  it('only the paid-out partner and admin can read a payout, and no client can write one', async () => {
    const partner = testEnv.authenticatedContext('partner-owner-1', { role: 'partner', pids: [partnerId] });
    await assertSucceeds(partner.firestore().doc(`payouts/${payoutId}`).get());

    const otherPartner = testEnv.authenticatedContext('partner-owner-2', { role: 'partner', pids: ['partner-2'] });
    await assertFails(otherPartner.firestore().doc(`payouts/${payoutId}`).get());

    await assertFails(partner.firestore().doc(`payouts/${payoutId}`).set({ status: 'failed' }, { merge: true }));
  });

  it('ledger and auditLog are admin-only and server-write-only', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc('ledger/entry-1').set({ reason: 'test' });
      await ctx.firestore().doc('auditLog/entry-1').set({ action: 'test' });
    });

    const admin = testEnv.authenticatedContext('admin-1', { role: 'admin', scopes: ['finance'] });
    await assertSucceeds(admin.firestore().doc('ledger/entry-1').get());
    await assertSucceeds(admin.firestore().doc('auditLog/entry-1').get());

    const driver = testEnv.authenticatedContext(driverUid, { role: 'driver' });
    await assertFails(driver.firestore().doc('ledger/entry-1').get());
    await assertFails(driver.firestore().doc('auditLog/entry-1').get());
    await assertFails(admin.firestore().doc('ledger/entry-1').set({ reason: 'x' }, { merge: true }));
  });
});
