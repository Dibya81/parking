import type { BookingStatus } from '../../../../shared/types';

/** Section 06: HELD -> CONFIRMED -> CHECKED_IN -> CHECKED_OUT -> COMPLETED, with side-exits. */
const ALLOWED_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  HELD: ['CONFIRMED', 'EXPIRED', 'CANCELLED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['CHECKED_OUT'],
  CHECKED_OUT: ['COMPLETED'],
  COMPLETED: ['REFUNDED'],
  EXPIRED: [],
  CANCELLED: ['REFUNDED'],
  NO_SHOW: [],
  REFUNDED: [],
};

export function canTransitionBooking(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
