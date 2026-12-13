import { describe, expect, it } from 'vitest';
import { canTransitionBooking } from '../../../src/domain/bookings/status';
import { cancellationRefundBps, computeRefundPaise } from '../../../src/domain/bookings/cancellation';

describe('canTransitionBooking', () => {
  it('allows the happy path', () => {
    expect(canTransitionBooking('HELD', 'CONFIRMED')).toBe(true);
    expect(canTransitionBooking('CONFIRMED', 'CHECKED_IN')).toBe(true);
    expect(canTransitionBooking('CHECKED_IN', 'CHECKED_OUT')).toBe(true);
    expect(canTransitionBooking('CHECKED_OUT', 'COMPLETED')).toBe(true);
  });

  it('allows the side-exits', () => {
    expect(canTransitionBooking('HELD', 'EXPIRED')).toBe(true);
    expect(canTransitionBooking('CONFIRMED', 'NO_SHOW')).toBe(true);
    expect(canTransitionBooking('CANCELLED', 'REFUNDED')).toBe(true);
  });

  it('blocks terminal states from moving again', () => {
    expect(canTransitionBooking('EXPIRED', 'CONFIRMED')).toBe(false);
    expect(canTransitionBooking('NO_SHOW', 'CHECKED_IN')).toBe(false);
  });

  it('blocks skipping check-in straight to checked-out', () => {
    expect(canTransitionBooking('CONFIRMED', 'CHECKED_OUT')).toBe(false);
  });
});

const policy = { fullRefundBeforeMinutes: 30, partialRefundBps: 5000 };

describe('cancellationRefundBps', () => {
  const startAt = new Date('2026-01-05T10:00:00.000Z');

  it('refunds in full more than 30 minutes before start', () => {
    const now = new Date('2026-01-05T09:00:00.000Z');
    expect(cancellationRefundBps(policy, now, startAt, false)).toBe(10_000);
  });

  it('refunds half inside the 30-minute window but before start', () => {
    const now = new Date('2026-01-05T09:45:00.000Z');
    expect(cancellationRefundBps(policy, now, startAt, false)).toBe(5000);
  });

  it('refunds nothing after start', () => {
    const now = new Date('2026-01-05T10:05:00.000Z');
    expect(cancellationRefundBps(policy, now, startAt, false)).toBe(0);
  });

  it('always refunds in full when partner-caused, even after start', () => {
    const now = new Date('2026-01-05T10:05:00.000Z');
    expect(cancellationRefundBps(policy, now, startAt, true)).toBe(10_000);
  });
});

describe('computeRefundPaise', () => {
  it('refunds only the parking share at a partial rate, keeping the fee', () => {
    expect(computeRefundPaise(10_000, 1000, 5000)).toBe(5000);
  });

  it('refunds the fee too at a full rate', () => {
    expect(computeRefundPaise(10_000, 1000, 10_000)).toBe(11_000);
  });

  it('refunds nothing at a zero rate', () => {
    expect(computeRefundPaise(10_000, 1000, 0)).toBe(0);
  });
});
