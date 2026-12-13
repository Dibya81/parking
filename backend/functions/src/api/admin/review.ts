import { adminSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { forbidden, notFound, NilluError, ERROR_CODES } from '../../core/errors';
import { canTransitionLot } from '../../domain/lots/status';
import { canTransitionPartner } from '../../domain/partners/status';
import { getPartnerDoc, setPartnerKycStatus, setPartnerStatus } from '../../repositories/partners';
import { getLotDoc, setLotStatus } from '../../repositories/lots';
import type { LotStatus, PartnerStatus } from '../../../../shared/types';

function requireAdminScope(
  request: { auth?: { token: Record<string, unknown> } | null },
  scope: string,
): void {
  const token = request.auth?.token;
  const scopes = (token?.scopes as string[] | undefined) ?? [];
  if (token?.role !== 'admin' || !scopes.includes(scope)) {
    throw forbidden(`Requires admin scope "${scope}"`);
  }
}

export const reviewPartner = defineCallable(
  adminSchemas.reviewPartnerSchema,
  async (data, request) => {
    requireAdminScope(request, 'ops');
    const snap = await getPartnerDoc(data.partnerId);
    if (!snap.exists) throw notFound('Partner');

    if (data.decision === 'approve') {
      const from = snap.data()?.status as PartnerStatus;
      if (!canTransitionPartner(from, 'active')) {
        throw new NilluError(
          ERROR_CODES.INVALID_STATE_TRANSITION,
          `Cannot approve a ${from} partner`,
        );
      }
      await setPartnerKycStatus(data.partnerId, 'verified');
      await setPartnerStatus(data.partnerId, 'active');
      return { status: 'active' as const };
    }

    await setPartnerKycStatus(data.partnerId, 'rejected');
    return { status: 'onboarding' as const };
  },
);

export const reviewLot = defineCallable(adminSchemas.reviewLotSchema, async (data, request) => {
  requireAdminScope(request, 'ops');
  const snap = await getLotDoc(data.lotId);
  if (!snap.exists) throw notFound('Lot');

  const from = snap.data()?.status as LotStatus;
  const to: LotStatus = data.decision === 'approve' ? 'live' : 'rejected';
  if (!canTransitionLot(from, to)) {
    throw new NilluError(
      ERROR_CODES.INVALID_STATE_TRANSITION,
      `Cannot move a ${from} lot to ${to}`,
    );
  }
  await setLotStatus(data.lotId, to);
  return { status: to };
});
