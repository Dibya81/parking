import { toZonedTime } from 'date-fns-tz';
import type { VehicleType } from '../../../../shared/types';
import { IST_TIME_ZONE } from '../../core/utils/time';
import type { RateSlab } from './computePrice';

export interface PricingRule {
  vehicleType: VehicleType;
  slab: RateSlab;
}

function timeWithinWindow(hhmm: string, window: { open: string; close: string }): boolean {
  // Overnight windows (e.g. 22:00-06:00) wrap past midnight.
  return window.open <= window.close
    ? hhmm >= window.open && hhmm < window.close
    : hhmm >= window.open || hhmm < window.close;
}

/**
 * Section 08: a lot can have several pricing rules per vehicle type (e.g. a
 * weekday rate and a weekend rate). The first rule whose day-of-week and
 * time-window constraints match `startAtIso` (evaluated in IST) wins; a
 * rule with no constraints matches unconditionally.
 */
export function selectApplicableSlab(
  rules: readonly PricingRule[],
  vehicleType: VehicleType,
  startAtIso: string,
): RateSlab | null {
  const zoned = toZonedTime(new Date(startAtIso), IST_TIME_ZONE);
  const dayOfWeek = zoned.getDay();
  const hhmm = `${String(zoned.getHours()).padStart(2, '0')}:${String(zoned.getMinutes()).padStart(2, '0')}`;

  for (const rule of rules) {
    if (rule.vehicleType !== vehicleType) continue;
    if (rule.slab.daysOfWeek && !rule.slab.daysOfWeek.includes(dayOfWeek)) continue;
    if (rule.slab.timeWindow && !timeWithinWindow(hhmm, rule.slab.timeWindow)) continue;
    return rule.slab;
  }
  return null;
}
