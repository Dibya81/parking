import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeAll, describe, expect, it } from 'vitest';
import { bootstrapSession, updateProfile } from '../../src/api/auth';
import { inviteMember, removeMember } from '../../src/api/partner/invites';

// Firestore/Auth are only touched once a test body runs `.run(...)`, well
// after this module (and this initializeApp() call) has finished loading.
initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? 'demo-nillu' });

function callableRequest(data: unknown, uid: string, token: Record<string, unknown> = {}) {
  return {
    data,
    auth: { uid, token: { role: 'driver', ...token } },
    rawRequest: {} as never,
  } as never;
}

describe('bootstrapSession + updateProfile', () => {
  it('creates a driver profile on first call and reflects consent gaps', async () => {
    const uid = `driver-${Date.now()}`;
    const result = await bootstrapSession.run(callableRequest({}, uid));
    expect(result.role).toBe('driver');
    expect(result.pendingActions).toEqual(['consent:terms', 'consent:privacy']);

    await updateProfile.run(callableRequest({ name: 'Test Driver' }, uid));
    const snap = await getFirestore().collection('users').doc(uid).get();
    expect(snap.data()?.name).toBe('Test Driver');
    // role/status were never touched by the client write.
    expect(snap.data()?.role).toBe('driver');
  });
});

describe('inviteMember', () => {
  const partnerId = 'partner-invite-test';

  beforeAll(async () => {
    await getFirestore().collection('partners').doc(partnerId).set({ legalName: 'Invite Test Partner' });
  });

  it('upgrades the invited user to role partner with the right pid, and persists membership', async () => {
    const ownerUid = `owner-${Date.now()}`;
    const phone = `+9199${Date.now().toString().slice(-8)}`;

    const result = await inviteMember.run(
      callableRequest(
        { partnerId, phoneOrEmail: phone, role: 'manager' },
        ownerUid,
        { role: 'partner', pids: [partnerId] },
      ),
    );

    const invitedUser = await getAuth().getUser(result.uid);
    expect(invitedUser.customClaims).toEqual({ role: 'partner', pids: [partnerId] });

    const memberSnap = await getFirestore()
      .collection('partners')
      .doc(partnerId)
      .collection('members')
      .doc(result.uid)
      .get();
    expect(memberSnap.data()?.role).toBe('manager');
    expect(memberSnap.data()?.invitedBy).toBe(ownerUid);
  });

  it('rejects an invite from someone who is not a member of that partner', async () => {
    const outsiderUid = `outsider-${Date.now()}`;
    await expect(
      inviteMember.run(
        callableRequest(
          { partnerId, phoneOrEmail: '+919000000000', role: 'viewer' },
          outsiderUid,
          { role: 'partner', pids: ['some-other-partner'] },
        ),
      ),
    ).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('removeMember clears the pid and reverts an otherwise-unaffiliated user to driver', async () => {
    const ownerUid = `owner-${Date.now()}`;
    const phone = `+9198${Date.now().toString().slice(-8)}`;
    const { uid } = await inviteMember.run(
      callableRequest({ partnerId, phoneOrEmail: phone, role: 'viewer' }, ownerUid, {
        role: 'partner',
        pids: [partnerId],
      }),
    );

    await removeMember.run(
      callableRequest({ partnerId, uid }, ownerUid, { role: 'partner', pids: [partnerId] }),
    );

    const user = await getAuth().getUser(uid);
    expect(user.customClaims).toEqual({ role: 'driver' });
  });
});
