import { createHash, timingSafeEqual } from 'node:crypto';

/** Section 11: gate devices authenticate via a per-device key, stored only hashed (with a server pepper). */
export function hashDeviceKey(rawKey: string, pepper: string): string {
  return createHash('sha256').update(`${rawKey}:${pepper}`).digest('hex');
}

export function verifyDeviceKey(rawKey: string, pepper: string, storedHash: string): boolean {
  try {
    const computed = Buffer.from(hashDeviceKey(rawKey, pepper), 'hex');
    const stored = Buffer.from(storedHash, 'hex');
    return computed.length === stored.length && timingSafeEqual(computed, stored);
  } catch {
    return false;
  }
}
