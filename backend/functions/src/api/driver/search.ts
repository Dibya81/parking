import { nanoid } from 'nanoid';
import { driverSchemas } from '../../../../shared/schemas';
import type { PriceBreakdown } from '../../../../shared/types';
import { defineCallable } from '../../core/validation/callable';
import { NilluError, ERROR_CODES, notFound } from '../../core/errors';
import { addMinutes } from '../../core/utils/time';
import { policyDefaults, quoteSigningSecret } from '../../config';
import { distanceMeters } from '../../domain/geo/distance';
import { geohashRangesForRadius } from '../../domain/geo/bounds';
import { computeParkingChargePaise, type RateSlab } from '../../domain/pricing/computePrice';
import { selectApplicableSlab, type PricingRule } from '../../domain/pricing/selectSlab';
import { signQuote, type QuotePayload } from '../../domain/quotes/sign';
import { getLotDoc, getLotPricing, queryLiveLotsInGeohashRanges } from '../../repositories/lots';
import { getAvailabilityNow } from '../../repositories/inventory';
import { enforceRateLimit } from '../../core/security/rateLimit';

export function toPricingRules(docs: FirebaseFirestore.QueryDocumentSnapshot[]): PricingRule[] {
  return docs.map((doc) => {
    const data = doc.data() as { vehicleType: PricingRule['vehicleType'] } & RateSlab;
    const { vehicleType, ...slab } = data;
    return { vehicleType, slab };
  });
}

export const searchLots = defineCallable(
  driverSchemas.searchLotsSchema,
  async (data, request) => {
    // Section 10: unauthenticated (requireAuth: false) -- rate-limit by caller IP.
    await enforceRateLimit(request.rawRequest.ip ?? 'unknown', 'searchLots', 60, 60);

    const center = { lat: data.lat, lng: data.lng };
    const ranges = geohashRangesForRadius(center, data.radiusM);
    const candidates = await queryLiveLotsInGeohashRanges(ranges);

    const results = candidates
      .map((doc) => {
        const lot = doc.data() as {
          geo: { lat: number; lng: number };
          sector: string;
          capacity: { car: number; bike: number };
          bookableShareBps?: number;
          name: string;
          address: string;
          rating: number | null;
          gateMode: string;
          covered?: boolean;
          ev?: boolean;
        };
        return { id: doc.id, lot, distanceM: distanceMeters(center, lot.geo) };
      })
      // geohash ranges are rectangular, so re-check the real circle.
      .filter((r) => r.distanceM <= data.radiusM)
      .filter((r) => !data.sector || r.lot.sector === data.sector)
      .filter((r) => (r.lot.capacity[data.vehicleType] ?? 0) > 0)
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, 30);

    const availabilities = await Promise.all(
      results.map((r) =>
        getAvailabilityNow(
          r.id,
          r.lot.capacity,
          r.lot.bookableShareBps ?? policyDefaults.defaultBookableShareBps,
        ),
      ),
    );

    return {
      lots: results.map((r, i) => ({
        lotId: r.id,
        name: r.lot.name,
        address: r.lot.address,
        sector: r.lot.sector,
        geo: r.lot.geo,
        distanceM: Math.round(r.distanceM),
        rating: r.lot.rating,
        gateMode: r.lot.gateMode,
        covered: r.lot.covered ?? false,
        ev: r.lot.ev ?? false,
        available: availabilities[i]!,
      })),
    };
  },
  { requireAuth: false },
);

export const getLot = defineCallable(
  driverSchemas.getLotSchema,
  async (data) => {
    const snap = await getLotDoc(data.lotId);
    if (!snap.exists || snap.data()?.status !== 'live') throw notFound('Lot');
    const lot = snap.data() as {
      capacity: { car: number; bike: number };
      bookableShareBps?: number;
    };
    const [pricingSnap, available] = await Promise.all([
      getLotPricing(data.lotId),
      getAvailabilityNow(
        data.lotId,
        lot.capacity,
        lot.bookableShareBps ?? policyDefaults.defaultBookableShareBps,
      ),
    ]);

    return {
      lotId: snap.id,
      ...(snap.data() as Record<string, unknown>),
      pricing: toPricingRules(pricingSnap.docs),
      available,
    };
  },
  { requireAuth: false },
);

export const getQuote = defineCallable(
  driverSchemas.getQuoteSchema,
  async (data, request) => {
    await enforceRateLimit(request.rawRequest.ip ?? 'unknown', 'getQuote', 60, 60);

    const lotSnap = await getLotDoc(data.lotId);
    if (!lotSnap.exists || lotSnap.data()?.status !== 'live') throw notFound('Lot');

    const startMs = Date.parse(data.startAt);
    const endMs = Date.parse(data.endAt);
    const durationMinutes = (endMs - startMs) / 60_000;
    if (!(durationMinutes > 0)) {
      throw new NilluError(ERROR_CODES.VALIDATION_ERROR, 'endAt must be after startAt');
    }
    if (durationMinutes > policyDefaults.maxBookingDurationMinutes) {
      throw new NilluError(
        ERROR_CODES.VALIDATION_ERROR,
        'Booking duration exceeds the maximum allowed',
      );
    }

    const pricingSnap = await getLotPricing(data.lotId);
    const rules = toPricingRules(pricingSnap.docs);
    const slab = selectApplicableSlab(rules, data.vehicleType, data.startAt);
    if (!slab) {
      throw new NilluError(
        ERROR_CODES.NOT_AVAILABLE,
        'No pricing configured for this vehicle type',
      );
    }

    // promoCode is accepted for forward compatibility with the promos
    // collection (Section 06) but discount application is not built yet.
    const parkingChargePaise = computeParkingChargePaise(slab, durationMinutes);
    const breakdown: PriceBreakdown = {
      lines: [
        { label: 'Parking charge', amountPaise: parkingChargePaise },
        { label: 'Convenience fee', amountPaise: policyDefaults.convenienceFeePaise },
      ],
      totalPaise: parkingChargePaise + policyDefaults.convenienceFeePaise,
    };

    const quoteId = nanoid();
    const expiresAt = addMinutes(new Date(), policyDefaults.quoteTtlMinutes).toISOString();
    const payload: QuotePayload = {
      quoteId,
      lotId: data.lotId,
      vehicleType: data.vehicleType,
      startAt: data.startAt,
      endAt: data.endAt,
      breakdown,
      expiresAt,
    };
    const signature = signQuote(payload, quoteSigningSecret.value());

    return { ...payload, signature };
  },
  { requireAuth: false, secrets: [quoteSigningSecret] },
);
