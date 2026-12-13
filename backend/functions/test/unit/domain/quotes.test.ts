import { describe, expect, it } from 'vitest';
import { signQuote, verifyQuoteSignature, type QuotePayload } from '../../../src/domain/quotes/sign';

const payload: QuotePayload = {
  quoteId: 'q1',
  lotId: 'lot-1',
  vehicleType: 'car',
  startAt: '2026-01-05T04:00:00.000Z',
  endAt: '2026-01-05T06:00:00.000Z',
  breakdown: { lines: [{ label: 'Parking', amountPaise: 2000 }], totalPaise: 2000 },
  expiresAt: '2026-01-05T04:05:00.000Z',
};
const secret = 'test-secret';

describe('quote signing', () => {
  it('verifies a signature produced for the same payload and secret', () => {
    const signature = signQuote(payload, secret);
    expect(verifyQuoteSignature(payload, signature, secret)).toBe(true);
  });

  it('rejects a signature if a nested breakdown field changes', () => {
    const signature = signQuote(payload, secret);
    const tampered: QuotePayload = {
      ...payload,
      breakdown: { ...payload.breakdown, totalPaise: 1 },
    };
    expect(verifyQuoteSignature(tampered, signature, secret)).toBe(false);
  });

  it('rejects a signature produced with a different secret', () => {
    const signature = signQuote(payload, secret);
    expect(verifyQuoteSignature(payload, signature, 'wrong-secret')).toBe(false);
  });

  it('is insensitive to key order (canonical serialization)', () => {
    const reordered: QuotePayload = {
      expiresAt: payload.expiresAt,
      endAt: payload.endAt,
      startAt: payload.startAt,
      vehicleType: payload.vehicleType,
      lotId: payload.lotId,
      quoteId: payload.quoteId,
      breakdown: payload.breakdown,
    };
    expect(signQuote(payload, secret)).toBe(signQuote(reordered, secret));
  });
});
