import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { makeTestEnv } from './testEnv';

const PROJECT_ID = 'nillu-rules-test-users-partners';

describe('firestore rules: users, partners', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    testEnv = await makeTestEnv(PROJECT_ID);
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.collection('users').doc('driver-1').set({
        role: 'driver',
        status: 'active',
        name: 'Asha',
        consents: {},
      });
      await db.collection('partners').doc('partner-1').set({ legalName: 'Demo Mall Pvt Ltd' });
      await db
        .collection('partners')
        .doc('partner-1')
        .collection('members')
        .doc('partner-owner-1')
        .set({ role: 'owner' });
    });
  });

  describe('users/{uid}', () => {
    it('lets a driver read their own profile', async () => {
      const ctx = testEnv.authenticatedContext('driver-1', { role: 'driver' });
      await assertSucceeds(ctx.firestore().collection('users').doc('driver-1').get());
    });

    it("blocks a driver from reading someone else's profile", async () => {
      const ctx = testEnv.authenticatedContext('driver-2', { role: 'driver' });
      await assertFails(ctx.firestore().collection('users').doc('driver-1').get());
    });

    it('blocks an unauthenticated read', async () => {
      const ctx = testEnv.unauthenticatedContext();
      await assertFails(ctx.firestore().collection('users').doc('driver-1').get());
    });

    it('lets a driver update only their own name/email', async () => {
      const ctx = testEnv.authenticatedContext('driver-1', { role: 'driver' });
      await assertSucceeds(
        ctx.firestore().collection('users').doc('driver-1').update({ name: 'Asha K' }),
      );
    });

    it('blocks a driver from writing their own role or status', async () => {
      const ctx = testEnv.authenticatedContext('driver-1', { role: 'driver' });
      await assertFails(
        ctx.firestore().collection('users').doc('driver-1').update({ role: 'admin' }),
      );
      await assertFails(
        ctx.firestore().collection('users').doc('driver-1').update({ status: 'suspended' }),
      );
    });
  });

  describe('partners/{partnerId}', () => {
    it('lets a member of the partner read the partner doc and its members', async () => {
      const ctx = testEnv.authenticatedContext('partner-owner-1', {
        role: 'partner',
        pids: ['partner-1'],
      });
      await assertSucceeds(ctx.firestore().collection('partners').doc('partner-1').get());
      await assertSucceeds(
        ctx.firestore().collection('partners').doc('partner-1').collection('members').get(),
      );
    });

    it('blocks a non-member from reading the partner doc', async () => {
      const ctx = testEnv.authenticatedContext('partner-outsider', {
        role: 'partner',
        pids: ['some-other-partner'],
      });
      await assertFails(ctx.firestore().collection('partners').doc('partner-1').get());
    });

    it('blocks any client write to the partner doc, even from a member', async () => {
      const ctx = testEnv.authenticatedContext('partner-owner-1', {
        role: 'partner',
        pids: ['partner-1'],
      });
      await assertFails(
        ctx.firestore().collection('partners').doc('partner-1').update({ legalName: 'Hacked' }),
      );
    });

    it("lets an admin read any partner", async () => {
      const ctx = testEnv.authenticatedContext('admin-1', { role: 'admin', scopes: ['ops'] });
      await assertSucceeds(ctx.firestore().collection('partners').doc('partner-1').get());
    });
  });
});
