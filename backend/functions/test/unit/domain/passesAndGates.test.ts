import { describe, expect, it } from 'vitest';
import {
  derivePassPublicKey,
  signPassToken,
  verifyPassToken,
  type PassPayload,
} from '../../../src/domain/passes/sign';
import { canTransitionPass } from '../../../src/domain/passes/status';
import {
  computeOverstayDuesPaise,
  computeOverstayMinutes,
} from '../../../src/domain/gates/overstay';
import { hashDeviceKey, verifyDeviceKey } from '../../../src/domain/devices/auth';
import nacl from 'tweetnacl';

const secretKey = Buffer.from(nacl.sign.keyPair().secretKey).toString('base64');
const payload: PassPayload = {
  passId: 'pass1',
  bookingId: 'b1',
  lotId: 'lot1',
  plate: 'KA05MX2201',
  vehicleType: 'car',
  validFrom: '2026-01-05T04:00:00.000Z',
  validTo: '2026-01-05T06:00:00.000Z',
};

describe('pass signing', () => {
  it('verifies a token against the derived public key', () => {
    const publicKey = derivePassPublicKey(secretKey);
    const token = signPassToken(payload, secretKey);
    expect(verifyPassToken(token, publicKey)).toEqual(payload);
  });

  it('rejects a tampered token', () => {
    const publicKey = derivePassPublicKey(secretKey);
    const token = signPassToken(payload, secretKey);
    const tampered = token.slice(0, -4) + 'abcd';
    expect(verifyPassToken(tampered, publicKey)).toBeNull();
  });

  it('rejects a token verified against the wrong public key', () => {
    const otherPublicKey = derivePassPublicKey(
      Buffer.from(nacl.sign.keyPair().secretKey).toString('base64'),
    );
    const token = signPassToken(payload, secretKey);
    expect(verifyPassToken(token, otherPublicKey)).toBeNull();
  });

  it('rejects a malformed token without throwing', () => {
    expect(verifyPassToken('not-a-valid-token', derivePassPublicKey(secretKey))).toBeNull();
  });
});

describe('canTransitionPass', () => {
  it('allows active to expire or be revoked', () => {
    expect(canTransitionPass('active', 'expired')).toBe(true);
    expect(canTransitionPass('active', 'revoked')).toBe(true);
  });

  it('blocks any transition out of a terminal state', () => {
    expect(canTransitionPass('expired', 'active')).toBe(false);
    expect(canTransitionPass('revoked', 'active')).toBe(false);
  });
});

describe('overstay dues', () => {
  const endAt = new Date('2026-01-05T10:00:00.000Z');

  it('charges nothing within the grace period', () => {
    expect(computeOverstayMinutes(endAt, new Date('2026-01-05T10:08:00.000Z'), 10)).toBe(0);
  });

  it('charges for whole hours beyond the grace period', () => {
    const minutes = computeOverstayMinutes(endAt, new Date('2026-01-05T11:05:00.000Z'), 10);
    expect(minutes).toBe(55); // 65 min late - 10 min grace
    expect(computeOverstayDuesPaise(minutes, 2000)).toBe(2000); // rounds up to 1 hour
  });
});

describe('device key hashing', () => {
  it('verifies a key hashed with the matching pepper', () => {
    const hash = hashDeviceKey('raw-device-key', 'pepper');
    expect(verifyDeviceKey('raw-device-key', 'pepper', hash)).toBe(true);
  });

  it('rejects the wrong pepper or key', () => {
    const hash = hashDeviceKey('raw-device-key', 'pepper');
    expect(verifyDeviceKey('raw-device-key', 'wrong-pepper', hash)).toBe(false);
    expect(verifyDeviceKey('wrong-key', 'pepper', hash)).toBe(false);
  });
});
