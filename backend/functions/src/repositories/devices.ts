import { FieldValue, getFirestore, type DocumentSnapshot } from 'firebase-admin/firestore';
import type { DeviceKind } from '../../../shared/types';

const devicesCol = () => getFirestore().collection('devices');

export async function registerDeviceDoc(input: {
  lotId: string;
  partnerId: string;
  kind: DeviceKind;
  keyHash: string;
}): Promise<string> {
  const ref = devicesCol().doc();
  await ref.set({ ...input, status: 'active', createdAt: FieldValue.serverTimestamp() });
  return ref.id;
}

export async function rotateDeviceKeyDoc(deviceId: string, newKeyHash: string): Promise<void> {
  await devicesCol()
    .doc(deviceId)
    .set({ keyHash: newKeyHash, rotatedAt: FieldValue.serverTimestamp() }, { merge: true });
}

export async function getDeviceDoc(deviceId: string): Promise<DocumentSnapshot> {
  return devicesCol().doc(deviceId).get();
}
