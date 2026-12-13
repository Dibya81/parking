import {
  FieldValue,
  getFirestore,
  type DocumentSnapshot,
  type Transaction,
} from 'firebase-admin/firestore';
import type {
  PartnerKycStatus,
  PartnerMemberRole,
  PartnerStatus,
  Sector,
} from '../../../shared/types';

const partnersCol = () => getFirestore().collection('partners');

export async function getPartnerDoc(partnerId: string): Promise<DocumentSnapshot> {
  return partnersCol().doc(partnerId).get();
}

export interface CreatePartnerInput {
  legalName: string;
  sector: Sector;
  contact: { name: string; phone: string; email?: string };
  commissionBps: number;
}

export async function createPartnerDoc(input: CreatePartnerInput): Promise<string> {
  const ref = partnersCol().doc();
  await ref.set({
    legalName: input.legalName,
    sector: input.sector,
    contact: input.contact,
    kycStatus: 'pending' satisfies PartnerKycStatus,
    status: 'onboarding' satisfies PartnerStatus,
    gstin: null,
    commissionBps: input.commissionBps,
    razorpayAccountId: null,
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export async function setPartnerKyc(
  partnerId: string,
  fields: {
    pan: string;
    gstin?: string;
    payout: unknown;
    filePaths: string[];
    kycStatus: PartnerKycStatus;
  },
): Promise<void> {
  await partnersCol().doc(partnerId).set(fields, { merge: true });
}

export async function setPartnerKycStatus(
  partnerId: string,
  kycStatus: PartnerKycStatus,
): Promise<void> {
  await partnersCol().doc(partnerId).set({ kycStatus }, { merge: true });
}

export async function setPartnerStatus(partnerId: string, status: PartnerStatus): Promise<void> {
  await partnersCol().doc(partnerId).set({ status }, { merge: true });
}

export async function addPartnerMember(
  partnerId: string,
  uid: string,
  role: PartnerMemberRole,
  invitedBy: string,
): Promise<void> {
  await partnersCol()
    .doc(partnerId)
    .collection('members')
    .doc(uid)
    .set({ role, invitedBy, createdAt: FieldValue.serverTimestamp() });
}

export async function getPartnerMember(partnerId: string, uid: string): Promise<DocumentSnapshot> {
  return partnersCol().doc(partnerId).collection('members').doc(uid).get();
}

export async function removePartnerMember(partnerId: string, uid: string): Promise<void> {
  await partnersCol().doc(partnerId).collection('members').doc(uid).delete();
}

export async function listPartnerMemberUids(partnerId: string): Promise<string[]> {
  const snap = await partnersCol().doc(partnerId).collection('members').get();
  return snap.docs.map((d) => d.id);
}

/**
 * `payableBalancePaise` is a materialized running total of what the
 * partner is currently owed -- the ledger (partner_payable:{partnerId}
 * lines) remains the audited source of truth, this is just a cheap
 * cache so payoutRun doesn't have to scan the whole ledger every night.
 */
export function adjustPartnerPayableBalance(
  tx: Transaction,
  partnerId: string,
  deltaPaise: number,
): void {
  tx.set(
    partnersCol().doc(partnerId),
    { payableBalancePaise: FieldValue.increment(deltaPaise) },
    { merge: true },
  );
}

export async function listPartnersWithPayableBalance() {
  return partnersCol().where('payableBalancePaise', '>', 0).get();
}
