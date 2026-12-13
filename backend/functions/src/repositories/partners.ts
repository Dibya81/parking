import { FieldValue, getFirestore, type DocumentSnapshot } from 'firebase-admin/firestore';
import type { PartnerMemberRole } from '../../../shared/types';

const partnersCol = () => getFirestore().collection('partners');

export async function getPartnerDoc(partnerId: string): Promise<DocumentSnapshot> {
  return partnersCol().doc(partnerId).get();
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

export async function getPartnerMember(
  partnerId: string,
  uid: string,
): Promise<DocumentSnapshot> {
  return partnersCol().doc(partnerId).collection('members').doc(uid).get();
}

export async function removePartnerMember(partnerId: string, uid: string): Promise<void> {
  await partnersCol().doc(partnerId).collection('members').doc(uid).delete();
}
