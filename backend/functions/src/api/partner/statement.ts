import { partnerSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { forbidden } from '../../core/errors';
import type { PriceBreakdown } from '../../../../shared/types';
import { listBookingsForPartnerInMonth } from '../../repositories/bookings';
import { listPayoutsForPartnerInMonth } from '../../repositories/payouts';

function requirePartnerMembership(
  request: { auth?: { token: Record<string, unknown> } | null },
  partnerId: string,
): void {
  const token = request.auth?.token;
  const pids = (token?.pids as string[] | undefined) ?? [];
  if (token?.role !== 'partner' || !pids.includes(partnerId)) {
    throw forbidden('Only a member of this partner can view this statement');
  }
}

/**
 * Section 09: a CA-review-grade GST invoice is out of scope here (noted
 * in the final report); this is a plain revenue/payout summary for the
 * month, computed straight from bookings/payouts -- no new ledger index
 * required, and good enough for a partner to sanity-check what they
 * were paid.
 */
export const getStatement = defineCallable(
  partnerSchemas.getStatementSchema,
  async (data, request) => {
    requirePartnerMembership(request, data.partnerId);

    const [year, month] = data.month.split('-').map(Number);
    const monthStart = new Date(Date.UTC(year!, month! - 1, 1));
    const monthEnd = new Date(Date.UTC(year!, month, 1));

    const [bookingsSnap, payoutsSnap] = await Promise.all([
      listBookingsForPartnerInMonth(data.partnerId, monthStart, monthEnd),
      listPayoutsForPartnerInMonth(data.partnerId, monthStart, monthEnd),
    ]);

    let bookingsCount = 0;
    let grossParkingChargePaise = 0;
    for (const doc of bookingsSnap.docs) {
      const booking = doc.data();
      if (
        booking.status !== 'COMPLETED' &&
        booking.status !== 'CHECKED_IN' &&
        booking.status !== 'CONFIRMED'
      )
        continue;
      const breakdown = booking.breakdown as PriceBreakdown | undefined;
      if (!breakdown) continue;
      bookingsCount += 1;
      const feePaise = breakdown.lines.find((l) => l.label === 'Convenience fee')?.amountPaise ?? 0;
      grossParkingChargePaise += breakdown.totalPaise - feePaise;
    }

    const payouts = payoutsSnap.docs.map((doc) => {
      const p = doc.data();
      return {
        payoutId: doc.id,
        amountPaise: p.amountPaise as number,
        status: p.status as string,
        transferId: p.transferId as string,
      };
    });
    const totalPaidOutPaise = payouts
      .filter((p) => p.status === 'processed')
      .reduce((sum, p) => sum + p.amountPaise, 0);

    return {
      month: data.month,
      bookingsCount,
      grossParkingChargePaise,
      totalPaidOutPaise,
      payouts,
    };
  },
);
