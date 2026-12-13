import { describe, expect, it } from 'vitest';
import {
  bookingCancelledNotification,
  bookingCompletedNotification,
  bookingConfirmedNotification,
} from '../../../src/domain/notifications/templates';

describe('notification templates', () => {
  it('formats the paid amount in rupees', () => {
    const n = bookingConfirmedNotification('Test Mall', 12345);
    expect(n.body).toContain('123.45');
  });

  it('mentions overstay dues only when present', () => {
    expect(bookingCompletedNotification('Test Mall', 0).body).not.toContain('Overstay');
    expect(bookingCompletedNotification('Test Mall', 5000).body).toContain('Overstay dues of ₹50.00');
  });

  it('mentions a refund only when the amount is positive', () => {
    expect(bookingCancelledNotification('Test Mall', 0).body).not.toContain('refund');
    expect(bookingCancelledNotification('Test Mall', 1000).body).toContain('refund of ₹10.00');
  });
});
