import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { makeTestEnv } from './testEnv';

describe('lots security rules', () => {
  let testEnv: RulesTestEnvironment;
  const partnerId = 'partner-1';
  const liveLotId = 'lot-live';
  const draftLotId = 'lot-draft';

  beforeAll(async () => {
    testEnv = await makeTestEnv('nillu-rules-lots-test');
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
      await db.doc(`lots/${liveLotId}`).set({ partnerId, status: 'live', name: 'Live Lot' });
      await db.doc(`lots/${draftLotId}`).set({ partnerId, status: 'draft', name: 'Draft Lot' });
      await db.doc(`lots/${liveLotId}/pricing/rule-1`).set({ vehicleType: 'car' });
      await db.doc(`lots/${liveLotId}/closures/closure-1`).set({ reason: 'cleaning' });
    });
  });

  it('anyone can read a live lot', async () => {
    const anon = testEnv.unauthenticatedContext();
    await assertSucceeds(anon.firestore().doc(`lots/${liveLotId}`).get());
  });

  it('a non-member cannot read a draft lot', async () => {
    const driver = testEnv.authenticatedContext('driver-1', { role: 'driver' });
    await assertFails(driver.firestore().doc(`lots/${draftLotId}`).get());
  });

  it('the owning partner member can read their draft lot', async () => {
    const owner = testEnv.authenticatedContext('partner-owner-1', { role: 'partner', pids: [partnerId] });
    await assertSucceeds(owner.firestore().doc(`lots/${draftLotId}`).get());
  });

  it('admin can read any lot regardless of status', async () => {
    const admin = testEnv.authenticatedContext('admin-1', { role: 'admin', scopes: ['ops'] });
    await assertSucceeds(admin.firestore().doc(`lots/${draftLotId}`).get());
  });

  it('no client can write a lot directly', async () => {
    const owner = testEnv.authenticatedContext('partner-owner-1', { role: 'partner', pids: [partnerId] });
    await assertFails(owner.firestore().doc(`lots/${draftLotId}`).set({ status: 'live' }, { merge: true }));
  });

  it('pricing is public once the lot is live', async () => {
    const anon = testEnv.unauthenticatedContext();
    await assertSucceeds(anon.firestore().doc(`lots/${liveLotId}/pricing/rule-1`).get());
  });

  it('closures are visible only to the partner and admin', async () => {
    const anon = testEnv.unauthenticatedContext();
    await assertFails(anon.firestore().doc(`lots/${liveLotId}/closures/closure-1`).get());

    const owner = testEnv.authenticatedContext('partner-owner-1', { role: 'partner', pids: [partnerId] });
    await assertSucceeds(owner.firestore().doc(`lots/${liveLotId}/closures/closure-1`).get());
  });

  it('inventory is never readable directly by any client', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc(`lots/${liveLotId}/inventory/2026-01-01`).set({ car: {} });
    });
    const owner = testEnv.authenticatedContext('partner-owner-1', { role: 'partner', pids: [partnerId] });
    await assertFails(owner.firestore().doc(`lots/${liveLotId}/inventory/2026-01-01`).get());
  });
});
