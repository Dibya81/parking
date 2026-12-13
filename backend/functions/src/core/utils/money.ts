/**
 * Money helpers. Every amount in this codebase is an integer number of
 * paise (Section "Non-negotiable rules": money is stored as integer paise,
 * never floats). These helpers are the only place paise <-> rupee
 * conversion happens, so rounding behaviour is consistent everywhere.
 */

export function assertPaise(value: number, label = 'amount'): void {
  if (!Number.isInteger(value)) {
    throw new Error(`${label} must be an integer number of paise, got ${value}`);
  }
  if (value < 0) {
    throw new Error(`${label} must not be negative, got ${value}`);
  }
}

export function sumPaise(values: readonly number[]): number {
  return values.reduce((total, v) => {
    assertPaise(v);
    return total + v;
  }, 0);
}

/** Applies basis points (1/100 of a percent) to a paise amount, rounding to the nearest paisa. */
export function applyBps(amountPaise: number, bps: number): number {
  assertPaise(amountPaise);
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) {
    throw new Error(`bps must be an integer between 0 and 10000, got ${bps}`);
  }
  return Math.round((amountPaise * bps) / 10_000);
}

export function paiseToRupeeString(amountPaise: number): string {
  assertPaise(amountPaise);
  const rupees = Math.trunc(amountPaise / 100);
  const paise = amountPaise % 100;
  return `${rupees}.${paise.toString().padStart(2, '0')}`;
}

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error(`rupees must be a finite number, got ${rupees}`);
  }
  return Math.round(rupees * 100);
}
