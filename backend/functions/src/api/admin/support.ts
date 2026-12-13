import { getFirestore } from 'firebase-admin/firestore';
import { adminSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { forbidden, notFound, NilluError, ERROR_CODES } from '../../core/errors';
import { policyDefaults, razorpayKeyId, razorpayKeySecret } from '../../config';
import { canTransitionLot } from '../../domain/lots/status';
import { writeLedgerEntry } from '../../repositories/ledger';
import { issueManualRefund, getBookingDoc } from '../../repositories/bookings';
import { getDisputeDoc, resolveDisputeDoc } from '../../repositories/disputes';
import { getLotDoc, setLotStatus } from '../../repositories/lots';
import { getPartnerDoc } from '../../repositories/partners';
import { getPaymentDoc } from '../../repositories/payments';
import { setUserStatus } from '../../repositories/users';
import { getUserClaims, setUserClaims } from '../../core/auth/claims';
import { writeAuditLogEntry } from '../../repositories/auditLog';
import { markRefundFailed, markRefundProcessed } from '../../repositories/refunds';
import { createRazorpayRefund } from '../../services/razorpay/client';
import { processPartnerPayout } from '../../scheduled/payoutRun';
import type { LotStatus } from '../../../../shared/types';

function requireAdminScope(request: { auth?: { token: Record<string, unknown> } | null }, scope: string): void {
  const token = request.auth?.token;
  const scopes = (token?.scopes as string[] | undefined) ?? [];
  if (token?.role !== 'admin' || !scopes.includes(scope)) {
    throw forbidden(`Requires admin scope "${scope}"`);
  }
}

export const issueRefund = defineCallable(
  adminSchemas.issueRefundSchema,
  async (data, request) => {
    const requiresFinance = data.amountPaise > policyDefaults.supportRefundLimitPaise;
    requireAdminScope(request, requiresFinance ? 'finance' : 'support');

    const paymentSnap = await getPaymentDoc(data.paymentId);
    if (!paymentSnap.exists) throw notFound('Payment');
    const bookingId = paymentSnap.data()?.bookingId as string;
    const bookingSnap = await getBookingDoc(bookingId);
    if (!bookingSnap.exists) throw notFound('Booking');
    const partnerSnap = await getPartnerDoc(bookingSnap.data()?.partnerId as string);
    const commissionBps = (partnerSnap.data()?.commissionBps as number | undefined) ?? policyDefaults.commissionBps;

    const result = await issueManualRefund(bookingId, data.amountPaise, 'support_goodwill', commissionBps);
    if ('error' in result) {
      throw new NilluError(ERROR_CODES.VALIDATION_ERROR, 'Could not issue this refund');
    }

    try {
      const gateway = await createRazorpayRefund(
        razorpayKeyId.value(),
        razorpayKeySecret.value(),
        result.razorpayPaymentId,
        result.amountPaise,
      );
      await markRefundProcessed(result.refundId, gateway.refundId);
    } catch (err) {
      await markRefundFailed(result.refundId, err instanceof Error ? err.message : 'Unknown error');
    }

    await writeAuditLogEntry({
      actorUid: request.auth!.uid,
      action: 'issue_refund',
      targetType: 'booking',
      targetId: bookingId,
      details: { amountPaise: data.amountPaise, reason: data.reason },
    });
    return { refundId: result.refundId, amountPaise: result.amountPaise };
  },
  { secrets: [razorpayKeyId, razorpayKeySecret] },
);

export const resolveDispute = defineCallable(
  adminSchemas.resolveDisputeSchema,
  async (data, request) => {
    requireAdminScope(request, 'support');
    const disputeSnap = await getDisputeDoc(data.disputeId);
    if (!disputeSnap.exists) throw notFound('Dispute');
    const bookingId = disputeSnap.data()?.bookingId as string;
    const refundPaise = data.refundPaise ?? 0;

    if (data.outcome === 'upheld' && refundPaise > 0) {
      const bookingSnap = await getBookingDoc(bookingId);
      if (!bookingSnap.exists) throw notFound('Booking');
      const partnerSnap = await getPartnerDoc(bookingSnap.data()?.partnerId as string);
      const commissionBps = (partnerSnap.data()?.commissionBps as number | undefined) ?? policyDefaults.commissionBps;
      const result = await issueManualRefund(bookingId, refundPaise, 'dispute', commissionBps);
      if (!('error' in result)) {
        try {
          const gateway = await createRazorpayRefund(
            razorpayKeyId.value(),
            razorpayKeySecret.value(),
            result.razorpayPaymentId,
            result.amountPaise,
          );
          await markRefundProcessed(result.refundId, gateway.refundId);
        } catch (err) {
          await markRefundFailed(result.refundId, err instanceof Error ? err.message : 'Unknown error');
        }
      }
    }

    await resolveDisputeDoc(data.disputeId, { outcome: data.outcome, refundPaise, resolvedBy: request.auth!.uid });
    await writeAuditLogEntry({
      actorUid: request.auth!.uid,
      action: 'resolve_dispute',
      targetType: 'dispute',
      targetId: data.disputeId,
      details: { outcome: data.outcome, refundPaise },
    });
    return { disputeId: data.disputeId, status: 'resolved' as const };
  },
  { secrets: [razorpayKeyId, razorpayKeySecret] },
);

export const suspendLot = defineCallable(adminSchemas.suspendLotSchema, async (data, request) => {
  requireAdminScope(request, 'ops');
  const snap = await getLotDoc(data.lotId);
  if (!snap.exists) throw notFound('Lot');
  const from = snap.data()?.status as LotStatus;
  if (!canTransitionLot(from, 'suspended')) {
    throw new NilluError(ERROR_CODES.INVALID_STATE_TRANSITION, `Cannot suspend a ${from} lot`);
  }
  await setLotStatus(data.lotId, 'suspended');
  await writeAuditLogEntry({
    actorUid: request.auth!.uid,
    action: 'suspend_lot',
    targetType: 'lot',
    targetId: data.lotId,
    details: { reason: data.reason },
  });
  return { lotId: data.lotId, status: 'suspended' as const };
});

export const suspendUser = defineCallable(adminSchemas.suspendUserSchema, async (data, request) => {
  requireAdminScope(request, 'ops');
  await setUserStatus(data.uid, 'suspended');
  await writeAuditLogEntry({
    actorUid: request.auth!.uid,
    action: 'suspend_user',
    targetType: 'user',
    targetId: data.uid,
    details: { reason: data.reason },
  });
  return { uid: data.uid, status: 'suspended' as const };
});

export const setUserRole = defineCallable(adminSchemas.setUserRoleSchema, async (data, request) => {
  requireAdminScope(request, 'super');
  const current = await getUserClaims(data.uid);
  await setUserClaims(data.uid, { ...current, role: data.role, scopes: data.scopes });
  await writeAuditLogEntry({
    actorUid: request.auth!.uid,
    action: 'set_user_role',
    targetType: 'user',
    targetId: data.uid,
    details: { role: data.role, scopes: data.scopes ?? [] },
  });
  return { uid: data.uid, role: data.role };
});

export const adjustLedger = defineCallable(adminSchemas.adjustLedgerSchema, async (data, request) => {
  requireAdminScope(request, 'finance');
  const lines = data.lines.map((l) => ({
    account: l.account,
    debitPaise: l.direction === 'debit' ? l.amountPaise : 0,
    creditPaise: l.direction === 'credit' ? l.amountPaise : 0,
  }));
  const adjustmentTag = `admin_adjustment:${Date.now()}`;
  await getFirestore().runTransaction((tx) => {
    writeLedgerEntry(tx, { bookingId: adjustmentTag, reason: data.reason, lines });
    return Promise.resolve();
  });
  await writeAuditLogEntry({
    actorUid: request.auth!.uid,
    action: 'adjust_ledger',
    targetType: 'ledger',
    targetId: adjustmentTag,
    details: { reason: data.reason, lines: data.lines },
  });
  return { adjustmentTag };
});

export const retryPayout = defineCallable(
  adminSchemas.retryPayoutSchema,
  async (data, request) => {
    requireAdminScope(request, 'finance');
    const payoutsCol = getFirestore().collection('payouts');
    const payoutSnap = await payoutsCol.doc(data.payoutId).get();
    if (!payoutSnap.exists) throw notFound('Payout');
    const partnerId = payoutSnap.data()?.partnerId as string;

    await processPartnerPayout(partnerId, razorpayKeyId.value(), razorpayKeySecret.value());
    await writeAuditLogEntry({
      actorUid: request.auth!.uid,
      action: 'retry_payout',
      targetType: 'payout',
      targetId: data.payoutId,
      details: { partnerId },
    });
    return { partnerId };
  },
  { secrets: [razorpayKeyId, razorpayKeySecret] },
);
