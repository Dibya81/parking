import { partnerSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { forbidden, notFound } from '../../core/errors';
import { NilluError, ERROR_CODES } from '../../core/errors';
import { computeLotGeohash } from '../../domain/lots/geohash';
import { canTransitionLot } from '../../domain/lots/status';
import { policyDefaults } from '../../config';
import { getPartnerDoc } from '../../repositories/partners';
import {
  addLotClosure,
  createLotDoc,
  getLotDoc,
  setLotPricing,
  setLotStatus,
  updateLotDoc,
} from '../../repositories/lots';
import type { LotStatus } from '../../../../shared/types';

function requirePartnerMembership(
  request: { auth?: { token: Record<string, unknown> } | null },
  partnerId: string,
): void {
  const token = request.auth?.token;
  const pids = (token?.pids as string[] | undefined) ?? [];
  if (token?.role !== 'partner' || !pids.includes(partnerId)) {
    throw forbidden('Only a member of this partner can manage this lot');
  }
}

export const createLot = defineCallable(partnerSchemas.createLotSchema, async (data, request) => {
  requirePartnerMembership(request, data.partnerId);
  const partnerSnap = await getPartnerDoc(data.partnerId);
  if (!partnerSnap.exists) throw notFound('Partner');

  const geo = { ...data.geo, geohash: computeLotGeohash(data.geo) };
  const lotId = await createLotDoc({
    partnerId: data.partnerId,
    partnerName: (partnerSnap.data()?.legalName as string | undefined) ?? '',
    name: data.name,
    address: data.address,
    geo,
    sector: data.sector,
    capacity: data.capacity,
    bookableShareBps: data.bookableShareBps ?? policyDefaults.defaultBookableShareBps,
    hours: data.hours,
    gateMode: data.gateMode,
    covered: data.covered ?? false,
    ev: data.ev ?? false,
  });
  return { lotId, status: 'draft' as const };
});

export const updateLot = defineCallable(partnerSchemas.updateLotSchema, async (data, request) => {
  const { lotId, ...fields } = data;
  const lotSnap = await getLotDoc(lotId);
  if (!lotSnap.exists) throw notFound('Lot');
  requirePartnerMembership(request, lotSnap.data()?.partnerId as string);

  const update: Record<string, unknown> = { ...fields };
  if (fields.geo) update.geo = { ...fields.geo, geohash: computeLotGeohash(fields.geo) };
  await updateLotDoc(lotId, update);
  return { lotId };
});

export const submitLotForReview = defineCallable(
  partnerSchemas.submitLotForReviewSchema,
  async (data, request) => {
    const lotSnap = await getLotDoc(data.lotId);
    if (!lotSnap.exists) throw notFound('Lot');
    requirePartnerMembership(request, lotSnap.data()?.partnerId as string);

    const from = lotSnap.data()?.status as LotStatus;
    if (!canTransitionLot(from, 'pending_review')) {
      throw new NilluError(
        ERROR_CODES.INVALID_STATE_TRANSITION,
        `Cannot submit a ${from} lot for review`,
      );
    }
    await setLotStatus(data.lotId, 'pending_review');
    return { status: 'pending_review' as const };
  },
);

export const setPricing = defineCallable(partnerSchemas.setPricingSchema, async (data, request) => {
  const lotSnap = await getLotDoc(data.lotId);
  if (!lotSnap.exists) throw notFound('Lot');
  requirePartnerMembership(request, lotSnap.data()?.partnerId as string);
  await setLotPricing(data.lotId, data.rules);
  return { ok: true };
});

export const setClosure = defineCallable(partnerSchemas.setClosureSchema, async (data, request) => {
  const lotSnap = await getLotDoc(data.lotId);
  if (!lotSnap.exists) throw notFound('Lot');
  requirePartnerMembership(request, lotSnap.data()?.partnerId as string);
  // Section 07: rejects if confirmed bookings clash, unless forced (which
  // refunds them). Bookings do not exist until Phase 5, so there is
  // nothing to clash with yet; `force` is accepted and ignored for now.
  const closureId = await addLotClosure(data.lotId, {
    from: data.from,
    to: data.to,
    reason: data.reason,
    createdBy: request.auth!.uid,
  });
  return { closureId };
});
