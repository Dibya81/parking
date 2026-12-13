import nacl from 'tweetnacl';
import type { VehicleType } from '../../../../shared/types';

export interface PassPayload {
  passId: string;
  bookingId: string;
  lotId: string;
  plate: string | null;
  vehicleType: VehicleType;
  validFrom: string;
  validTo: string;
}

function secretKeyBytes(secretKeyBase64: string): Uint8Array {
  return new Uint8Array(Buffer.from(secretKeyBase64, 'base64'));
}

/** Section 09: the gate's own verification needs the public half of the signing key. */
export function derivePassPublicKey(secretKeyBase64: string): string {
  const keyPair = nacl.sign.keyPair.fromSecretKey(secretKeyBytes(secretKeyBase64));
  return Buffer.from(keyPair.publicKey).toString('base64');
}

/**
 * Section 09: a pass is an Ed25519-signed, compact token (`<payload>.<sig>`,
 * both base64url) a gate device or attendant app can verify completely
 * offline against the published public key -- no network round-trip at
 * the barrier.
 */
export function signPassToken(payload: PassPayload, secretKeyBase64: string): string {
  const message = Buffer.from(JSON.stringify(payload), 'utf8');
  const signature = nacl.sign.detached(message, secretKeyBytes(secretKeyBase64));
  return `${message.toString('base64url')}.${Buffer.from(signature).toString('base64url')}`;
}

export function verifyPassToken(token: string, publicKeyBase64: string): PassPayload | null {
  const [payloadPart, sigPart] = token.split('.');
  if (!payloadPart || !sigPart) return null;
  try {
    const message = Buffer.from(payloadPart, 'base64url');
    const signature = Buffer.from(sigPart, 'base64url');
    const publicKey = new Uint8Array(Buffer.from(publicKeyBase64, 'base64'));
    if (!nacl.sign.detached.verify(new Uint8Array(message), new Uint8Array(signature), publicKey)) {
      return null;
    }
    return JSON.parse(message.toString('utf8')) as PassPayload;
  } catch {
    return null;
  }
}
