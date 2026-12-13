export interface LedgerLine {
  account: string;
  debitPaise: number;
  creditPaise: number;
}

export interface LedgerEntry {
  bookingId: string;
  reason: string;
  lines: LedgerLine[];
}

/** Section "Non-negotiable rules": the ledger is double-entry; every entry must balance. */
export function isBalanced(lines: readonly LedgerLine[]): boolean {
  const debits = lines.reduce((sum, l) => sum + l.debitPaise, 0);
  const credits = lines.reduce((sum, l) => sum + l.creditPaise, 0);
  return debits === credits;
}

/**
 * Standard entry for a confirmed booking payment: cash in on the gateway,
 * split between what is owed to the partner and the platform's own
 * revenue (commission + convenience fee).
 */
export function buildPaymentCapturedEntry(input: {
  bookingId: string;
  partnerId: string;
  parkingChargePaise: number;
  convenienceFeePaise: number;
  commissionBps: number;
}): LedgerEntry {
  const commissionPaise = Math.round((input.parkingChargePaise * input.commissionBps) / 10_000);
  const partnerPayablePaise = input.parkingChargePaise - commissionPaise;
  const platformRevenuePaise = commissionPaise + input.convenienceFeePaise;
  const totalPaise = input.parkingChargePaise + input.convenienceFeePaise;

  return {
    bookingId: input.bookingId,
    reason: 'payment_captured',
    lines: [
      { account: 'cash_gateway', debitPaise: totalPaise, creditPaise: 0 },
      { account: `partner_payable:${input.partnerId}`, debitPaise: 0, creditPaise: partnerPayablePaise },
      { account: 'platform_revenue', debitPaise: 0, creditPaise: platformRevenuePaise },
    ],
  };
}

/**
 * Reverses a prior payment-captured entry pro-rata to the refund amount.
 * Corrections are new entries (Section "Non-negotiable rules": ledger
 * entries are immutable), never edits to the original.
 */
export function buildRefundEntry(input: {
  bookingId: string;
  partnerId: string;
  refundPaise: number;
  parkingChargePaise: number;
  convenienceFeePaise: number;
  commissionBps: number;
}): LedgerEntry {
  const totalPaise = input.parkingChargePaise + input.convenienceFeePaise;
  if (input.refundPaise <= 0 || input.refundPaise > totalPaise) {
    throw new RangeError('refundPaise must be within (0, totalPaise]');
  }
  // Refund the fee first (it is only ever refunded in full, by
  // cancellationRefundBps's contract), then whatever share of the parking
  // charge the refund amount covers.
  const feeRefund = Math.min(input.refundPaise, input.convenienceFeePaise);
  const parkingRefund = input.refundPaise - feeRefund;
  const commissionShare = Math.round((parkingRefund * input.commissionBps) / 10_000);
  const partnerShare = parkingRefund - commissionShare;
  const platformShare = commissionShare + feeRefund;

  return {
    bookingId: input.bookingId,
    reason: 'refund',
    lines: [
      { account: 'cash_gateway', debitPaise: 0, creditPaise: input.refundPaise },
      { account: `partner_payable:${input.partnerId}`, debitPaise: partnerShare, creditPaise: 0 },
      { account: 'platform_revenue', debitPaise: platformShare, creditPaise: 0 },
    ],
  };
}

/**
 * Overstay dues are recorded as an accrual at checkout time -- nothing
 * has actually been collected yet (that happens out-of-band, e.g. an
 * auto-debit on the driver's saved payment method, outside this phase's
 * scope), so the debit sits in a receivable account pending collection.
 */
/** Money actually leaving the gateway escrow to the partner's bank/UPI account via a payout run. */
export function buildPayoutEntry(input: { partnerId: string; amountPaise: number }): LedgerEntry {
  if (input.amountPaise <= 0) {
    throw new RangeError('amountPaise must be positive');
  }
  return {
    bookingId: `payout:${input.partnerId}`,
    reason: 'payout',
    lines: [
      { account: `partner_payable:${input.partnerId}`, debitPaise: input.amountPaise, creditPaise: 0 },
      { account: 'cash_gateway', debitPaise: 0, creditPaise: input.amountPaise },
    ],
  };
}

export function buildOverstayDuesEntry(input: { bookingId: string; driverUid: string; duesPaise: number }): LedgerEntry {
  if (input.duesPaise <= 0) {
    throw new RangeError('duesPaise must be positive');
  }
  return {
    bookingId: input.bookingId,
    reason: 'overstay_dues',
    lines: [
      { account: `driver_receivable:${input.driverUid}`, debitPaise: input.duesPaise, creditPaise: 0 },
      { account: 'platform_revenue', debitPaise: 0, creditPaise: input.duesPaise },
    ],
  };
}
