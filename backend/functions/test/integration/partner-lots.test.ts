import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { startOnboarding } from '../../src/api/partner/onboarding';
import { createLot, submitLotForReview } from '../../src/api/partner/lots';
import { reviewLot, reviewPartner } from '../../src/api/admin/review';

initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? 'demo-nillu' });

function callableRequest(data: unknown, uid: string, token: Record<string, unknown> = {}) {
  return {
    data,
    auth: { uid, token: { role: 'driver', ...token } },
    rawRequest: {} as never,
  } as never;
}

async function waitForGeohash(lotId: string, timeoutMs = 5000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const snap = await getFirestore().collection('lots').doc(lotId).get();
    const geo = snap.data()?.geo as { geohash?: string } | undefined;
    const geohash = geo?.geohash;
    if (geohash) return geohash;
    if (Date.now() > deadline) throw new Error('onLotWritten did not set a geohash in time');
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

describe('partner onboarding -> lot lifecycle', () => {
  it('takes a lot from draft through admin approval to live, with a geohash set by the trigger', async () => {
    const ownerUid = `partner-owner-${Date.now()}`;
    await getAuth().createUser({ uid: ownerUid, phoneNumber: '+919876500010' });
    const { partnerId } = await startOnboarding.run(
      callableRequest(
        {
          legalName: 'Integration Test Mall',
          sector: 'mall',
          contact: { name: 'Owner', phone: '+919876500000' },
        },
        ownerUid,
      ),
    );

    const { lotId, status: createdStatus } = await createLot.run(
      callableRequest(
        {
          partnerId,
          name: 'Integration Test Lot',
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
    expect(createdStatus).toBe('draft');

    // computed inline by createLot, so it is already correct -- the
    // trigger's job is to keep it correct even without a direct caller.
    const initialGeohash = await waitForGeohash(lotId);
    expect(initialGeohash.length).toBeGreaterThan(0);

    await submitLotForReview.run(
      callableRequest({ lotId }, ownerUid, { role: 'partner', pids: [partnerId] }),
    );
    const pendingSnap = await getFirestore().collection('lots').doc(lotId).get();
    expect(pendingSnap.data()?.status).toBe('pending_review');

    const adminUid = `admin-${Date.now()}`;
    await reviewPartner.run(
      callableRequest({ partnerId, decision: 'approve' }, adminUid, {
        role: 'admin',
        scopes: ['ops'],
      }),
    );
    const { status: lotStatus } = await reviewLot.run(
      callableRequest({ lotId, decision: 'approve' }, adminUid, { role: 'admin', scopes: ['ops'] }),
    );
    expect(lotStatus).toBe('live');

    const partnerSnap = await getFirestore().collection('partners').doc(partnerId).get();
    expect(partnerSnap.data()?.status).toBe('active');
    expect(partnerSnap.data()?.kycStatus).toBe('verified');
  });

  it('rejects review from a non-admin caller', async () => {
    const ownerUid = `partner-owner-${Date.now()}`;
    await getAuth().createUser({ uid: ownerUid, phoneNumber: '+919876500011' });
    const { partnerId } = await startOnboarding.run(
      callableRequest(
        {
          legalName: 'Second Test Partner',
          sector: 'office',
          contact: { name: 'Owner', phone: '+919876500001' },
        },
        ownerUid,
      ),
    );
    await expect(
      reviewPartner.run(
        callableRequest({ partnerId, decision: 'approve' }, ownerUid, {
          role: 'partner',
          pids: [partnerId],
        }),
      ),
    ).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
