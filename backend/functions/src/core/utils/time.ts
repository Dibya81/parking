import { toZonedTime, format } from 'date-fns-tz';

/** Every clock-facing display is in this zone (Section "Non-negotiable rules"). */
export const IST_TIME_ZONE = 'Asia/Kolkata';

/** Rounds a date outward to the nearest 15-minute slot boundary (Section 08). */
export function floorTo15Min(date: Date): Date {
  const ms = 15 * 60 * 1000;
  return new Date(Math.floor(date.getTime() / ms) * ms);
}

export function ceilTo15Min(date: Date): Date {
  const ms = 15 * 60 * 1000;
  return new Date(Math.ceil(date.getTime() / ms) * ms);
}

/** The 15-minute slot index within a day, 0-95. */
export function slotIndexOf(date: Date): number {
  const ist = toZonedTime(date, IST_TIME_ZONE);
  return ist.getHours() * 4 + Math.floor(ist.getMinutes() / 15);
}

/** The inventory day key (YYYY-MM-DD) a UTC instant falls on, in IST. */
export function inventoryDayKey(date: Date): string {
  return format(toZonedTime(date, IST_TIME_ZONE), 'yyyy-MM-dd', { timeZone: IST_TIME_ZONE });
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

export function formatIst(date: Date, pattern = 'dd MMM yyyy, HH:mm'): string {
  return format(toZonedTime(date, IST_TIME_ZONE), pattern, { timeZone: IST_TIME_ZONE });
}
