import { randomBytes } from 'node:crypto';
import { partnerSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { forbidden, notFound } from '../../core/errors';
import { devicePepper } from '../../config';
import { hashDeviceKey } from '../../domain/devices/auth';
import { getLotDoc } from '../../repositories/lots';
import { getDeviceDoc, registerDeviceDoc, rotateDeviceKeyDoc } from '../../repositories/devices';

function requirePartnerMembership(request: { auth?: { token: Record<string, unknown> } | null }, partnerId: string): void {
  const token = request.auth?.token;
  const pids = (token?.pids as string[] | undefined) ?? [];
  if (token?.role !== 'partner' || !pids.includes(partnerId)) {
    throw forbidden('Only a member of this partner can manage this device');
  }
}

function generateRawDeviceKey(): string {
  return randomBytes(24).toString('base64url');
}

/**
 * Section 11: the raw key is returned exactly once, here, for the partner
 * to flash onto the device; only its hash is ever persisted, so there is
 * nothing to leak afterwards even if the Firestore doc is read.
 */
export const registerDevice = defineCallable(
  partnerSchemas.registerDeviceSchema,
  async (data, request) => {
    const lotSnap = await getLotDoc(data.lotId);
    if (!lotSnap.exists) throw notFound('Lot');
    const partnerId = lotSnap.data()?.partnerId as string;
    requirePartnerMembership(request, partnerId);

    const rawKey = generateRawDeviceKey();
    const deviceId = await registerDeviceDoc({
      lotId: data.lotId,
      partnerId,
      kind: data.kind,
      keyHash: hashDeviceKey(rawKey, devicePepper.value()),
    });
    return { deviceId, rawKey };
  },
  { secrets: [devicePepper] },
);

export const rotateDeviceKey = defineCallable(
  partnerSchemas.rotateDeviceKeySchema,
  async (data, request) => {
    const deviceSnap = await getDeviceDoc(data.deviceId);
    if (!deviceSnap.exists) throw notFound('Device');
    requirePartnerMembership(request, deviceSnap.data()?.partnerId as string);

    const rawKey = generateRawDeviceKey();
    await rotateDeviceKeyDoc(data.deviceId, hashDeviceKey(rawKey, devicePepper.value()));
    return { deviceId: data.deviceId, rawKey };
  },
  { secrets: [devicePepper] },
);
