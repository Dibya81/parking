import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PriceBreakdown, VehicleType } from '../../../../shared/types';

export interface QuotePayload {
  quoteId: string;
  lotId: string;
  vehicleType: VehicleType;
  startAt: string;
  endAt: string;
  breakdown: PriceBreakdown;
  expiresAt: string;
}

/**
 * Section 08: getQuote returns a signed, short-lived quote; createBooking
 * re-verifies the signature so a client can never alter the price or the
 * expiry between the two calls. No Firestore round-trip is needed -- the
 * payload carries everything and the signature proves it is untampered.
 */
// A plain `JSON.stringify(payload, Object.keys(payload).sort())` only sorts
// the top level: the array-form replacer filters every nested object's keys
// against that same top-level list too, which would silently drop
// `breakdown`'s own fields from what gets signed. This sorts keys at every
// level instead, so the whole payload -- including nested breakdown lines --
// is covered by the signature.
function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = canonicalize((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

function canonicalPayload(payload: QuotePayload): string {
  return JSON.stringify(canonicalize(payload));
}

export function signQuote(payload: QuotePayload, secret: string): string {
  return createHmac('sha256', secret).update(canonicalPayload(payload)).digest('hex');
}

export function verifyQuoteSignature(payload: QuotePayload, signature: string, secret: string): boolean {
  const expected = signQuote(payload, secret);
  const expectedBuf = Buffer.from(expected, 'hex');
  const actualBuf = Buffer.from(signature, 'hex');
  return expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);
}
