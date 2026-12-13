import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import type { GateDirection, GateSource } from '../../../shared/types';

const gateEventsCol = () => getFirestore().collection('gateEvents');

export interface GateEventInput {
  lotId: string;
  bookingId: string | null;
  plate: string | null;
  direction: GateDirection;
  source: GateSource;
  actorUid: string | null;
  deviceId: string | null;
  clientEventId: string | null;
  occurredAt: string;
}

export async function recordGateEvent(input: GateEventInput): Promise<string> {
  const ref = gateEventsCol().doc();
  await ref.set({ ...input, createdAt: FieldValue.serverTimestamp() });
  return ref.id;
}

/**
 * Section 11: the offline sync queue and ANPR ingest both replay events
 * that may already have landed; `clientEventId` is the dedupe key.
 */
export async function gateEventWithClientIdExists(clientEventId: string): Promise<boolean> {
  const snap = await gateEventsCol().where('clientEventId', '==', clientEventId).limit(1).get();
  return !snap.empty;
}
