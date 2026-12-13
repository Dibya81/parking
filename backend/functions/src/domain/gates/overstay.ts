/** Section 14: dues only accrue once a checkout is more than the grace period past the booked end. */
export function computeOverstayMinutes(
  endAt: Date,
  checkOutAt: Date,
  graceMinutes: number,
): number {
  const lateMinutes = (checkOutAt.getTime() - endAt.getTime()) / 60_000 - graceMinutes;
  return Math.max(0, Math.ceil(lateMinutes));
}

/** Billed in whole hours at the lot's own per-hour rate, same slab the original booking used. */
export function computeOverstayDuesPaise(overstayMinutes: number, perHourPaise: number): number {
  if (overstayMinutes <= 0) return 0;
  return Math.ceil(overstayMinutes / 60) * perHourPaise;
}
