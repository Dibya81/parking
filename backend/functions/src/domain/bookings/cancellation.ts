export interface CancellationPolicy {
  fullRefundBeforeMinutes: number;
  partialRefundBps: number;
}

/**
 * Section 14 founder decision: >30 min before start -> full refund; inside
 * that window but before start -> 50%; after start -> 0%. Partner-caused
 * cancellations (lot closure etc.) always refund 100% including the
 * convenience fee, handled separately by the caller.
 */
export function cancellationRefundBps(
  policy: CancellationPolicy,
  now: Date,
  startAt: Date,
  partnerCaused: boolean,
): number {
  if (partnerCaused) return 10_000;
  const minutesToStart = (startAt.getTime() - now.getTime()) / 60_000;
  if (minutesToStart < 0) return 0;
  if (minutesToStart >= policy.fullRefundBeforeMinutes) return 10_000;
  return policy.partialRefundBps;
}

/** Applies a refund share to the parking charge; the convenience fee is refunded only at 100% (partner-caused) or kept otherwise. */
export function computeRefundPaise(
  parkingChargePaise: number,
  convenienceFeePaise: number,
  refundBps: number,
): number {
  const parkingRefund = Math.round((parkingChargePaise * refundBps) / 10_000);
  const feeRefund = refundBps === 10_000 ? convenienceFeePaise : 0;
  return parkingRefund + feeRefund;
}
