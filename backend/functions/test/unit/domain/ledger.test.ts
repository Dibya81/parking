import { describe, expect, it } from 'vitest';
import {
  buildOverstayDuesEntry,
  buildPaymentCapturedEntry,
  buildPayoutEntry,
  buildRefundEntry,
  isBalanced,
} from '../../../src/domain/ledger/entries';

describe('buildPaymentCapturedEntry', () => {
  it('balances and splits commission correctly', () => {
    const entry = buildPaymentCapturedEntry({
      bookingId: 'b1',
      partnerId: 'p1',
      parkingChargePaise: 10_000,
      convenienceFeePaise: 1000,
      commissionBps: 1500,
    });
    expect(isBalanced(entry.lines)).toBe(true);
    const cash = entry.lines.find((l) => l.account === 'cash_gateway')!;
    expect(cash.debitPaise).toBe(11_000);
    const partner = entry.lines.find((l) => l.account === 'partner_payable:p1')!;
    expect(partner.creditPaise).toBe(8500); // 10000 - 15% commission
    const revenue = entry.lines.find((l) => l.account === 'platform_revenue')!;
    expect(revenue.creditPaise).toBe(1500 + 1000); // commission + fee
  });
});

describe('buildRefundEntry', () => {
  it('balances a full refund', () => {
    const entry = buildRefundEntry({
      bookingId: 'b1',
      partnerId: 'p1',
      refundPaise: 11_000,
      parkingChargePaise: 10_000,
      convenienceFeePaise: 1000,
      commissionBps: 1500,
    });
    expect(isBalanced(entry.lines)).toBe(true);
    const cash = entry.lines.find((l) => l.account === 'cash_gateway')!;
    expect(cash.creditPaise).toBe(11_000);
  });

  it('balances a partial refund (fee kept)', () => {
    const entry = buildRefundEntry({
      bookingId: 'b1',
      partnerId: 'p1',
      refundPaise: 5000,
      parkingChargePaise: 10_000,
      convenienceFeePaise: 1000,
      commissionBps: 1500,
    });
    expect(isBalanced(entry.lines)).toBe(true);
  });

  it('rejects a refund larger than what was paid', () => {
    expect(() =>
      buildRefundEntry({
        bookingId: 'b1',
        partnerId: 'p1',
        refundPaise: 20_000,
        parkingChargePaise: 10_000,
        convenienceFeePaise: 1000,
        commissionBps: 1500,
      }),
    ).toThrow();
  });
});

describe('buildPayoutEntry', () => {
  it('balances a payout transfer', () => {
    const entry = buildPayoutEntry({ partnerId: 'p1', amountPaise: 8500 });
    expect(isBalanced(entry.lines)).toBe(true);
  });

  it('rejects a non-positive payout amount', () => {
    expect(() => buildPayoutEntry({ partnerId: 'p1', amountPaise: 0 })).toThrow();
  });
});

describe('buildOverstayDuesEntry', () => {
  it('balances an overstay dues accrual', () => {
    const entry = buildOverstayDuesEntry({ bookingId: 'b1', driverUid: 'u1', duesPaise: 2000 });
    expect(isBalanced(entry.lines)).toBe(true);
  });

  it('rejects a non-positive dues amount', () => {
    expect(() =>
      buildOverstayDuesEntry({ bookingId: 'b1', driverUid: 'u1', duesPaise: 0 }),
    ).toThrow();
  });
});
