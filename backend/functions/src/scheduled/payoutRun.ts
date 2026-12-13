import { getFirestore } from 'firebase-admin/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { REGION, razorpayKeyId, razorpayKeySecret } from '../config';
import { buildPayoutEntry } from '../domain/ledger/entries';
import { writeLedgerEntry } from '../repositories/ledger';
import {
  adjustPartnerPayableBalance,
  getPartnerDoc,
  listPartnersWithPayableBalance,
} from '../repositories/partners';
import { createPayoutDoc } from '../repositories/payouts';
import { createRouteTransfer } from '../services/razorpay/route';

/**
 * Decrements by the exact amount just transferred, not a reset to zero --
 * any balance a booking confirms concurrently, after this read, is left
 * untouched for the next run rather than being swept up (or lost).
 */
export async function processPartnerPayout(
  partnerId: string,
  keyId: string,
  keySecret: string,
): Promise<void> {
  const partnerSnap = await getPartnerDoc(partnerId);
  const amountPaise = (partnerSnap.data()?.payableBalancePaise as number | undefined) ?? 0;
  if (amountPaise <= 0) return;

  try {
    const transfer = await createRouteTransfer(keyId, keySecret, partnerId, amountPaise);
    await getFirestore().runTransaction((tx) => {
      adjustPartnerPayableBalance(tx, partnerId, -amountPaise);
      writeLedgerEntry(tx, buildPayoutEntry({ partnerId, amountPaise }));
      return Promise.resolve();
    });
    await createPayoutDoc({
      partnerId,
      amountPaise,
      transferId: transfer.transferId,
      status: 'processed',
    });
  } catch (err) {
    await createPayoutDoc({
      partnerId,
      amountPaise,
      transferId: '',
      status: 'failed',
      errorMessage: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}

export const payoutRun = onSchedule(
  { schedule: 'every 24 hours', region: REGION, secrets: [razorpayKeyId, razorpayKeySecret] },
  async () => {
    const snap = await listPartnersWithPayableBalance();
    for (const doc of snap.docs) {
      await processPartnerPayout(doc.id, razorpayKeyId.value(), razorpayKeySecret.value());
    }
  },
);
