import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { makeStorageTestEnv } from './testEnv';

describe('storage security rules', () => {
  let testEnv: RulesTestEnvironment;
  const partnerId = 'partner-1';
  const liveLotId = 'lot-live';
  const draftLotId = 'lot-draft';

  beforeAll(async () => {
    // Storage rules' `firestore.get()` cross-service call reads the actual
    // Firestore emulator for the project bound by `--project` (singleProjectMode
    // in firebase.json), so this must match it exactly -- a distinct fake
    // project id here resolves to no document and fails every call.
    testEnv = await makeStorageTestEnv(process.env.GCLOUD_PROJECT ?? 'demo-nillu');
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc(`lots/${liveLotId}`).set({ status: 'live' });
      await ctx.firestore().doc(`lots/${draftLotId}`).set({ status: 'draft' });
    });
  });

  it('no client, not even the partner owner, can write a KYC document directly', async () => {
    const owner = testEnv.authenticatedContext('partner-owner-1', { role: 'partner', pids: [partnerId] });
    await assertFails(
      Promise.resolve(owner.storage().ref(`kyc/${partnerId}/pan.pdf`).putString('fake-pdf-bytes')),
    );
  });

  it('only an admin can read a KYC document directly through the SDK', async () => {
    const owner = testEnv.authenticatedContext('partner-owner-1', { role: 'partner', pids: [partnerId] });
    await assertFails(owner.storage().ref(`kyc/${partnerId}/pan.pdf`).getDownloadURL());

    const admin = testEnv.authenticatedContext('admin-1', { role: 'admin' });
    // The object does not exist (uploads only happen via signed URL), so a
    // permission-denied vs. not-found distinction would be ambiguous; what
    // matters here is that rules do not reject the admin outright.
    await assertSucceeds(
      admin
        .storage()
        .ref(`kyc/${partnerId}/pan.pdf`)
        .getDownloadURL()
        .catch((err: { code?: string }) => {
          if (err?.code === 'storage/object-not-found') return 'ok';
          throw err;
        }),
    );
  });

  it('lot photos are public once the lot is live, and private while draft', async () => {
    const anon = testEnv.unauthenticatedContext();
    await assertFails(anon.storage().ref(`lots/${draftLotId}/photos/a.jpg`).getDownloadURL());

    // A live lot's photo path is allowed by rules even if the object is
    // missing in this test fixture; the permission check happens first.
    await assertSucceeds(
      anon
        .storage()
        .ref(`lots/${liveLotId}/photos/a.jpg`)
        .getDownloadURL()
        .catch((err: { code?: string }) => {
          if (err?.code === 'storage/object-not-found') return 'ok';
          throw err;
        }),
    );
  });
});
