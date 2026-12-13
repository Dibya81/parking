import { describe, expect, it } from 'vitest';
import {
  applyBps,
  assertPaise,
  paiseToRupeeString,
  rupeesToPaise,
  sumPaise,
} from '../../../src/core/utils/money';

describe('money', () => {
  it('rejects non-integer or negative paise', () => {
    expect(() => assertPaise(10.5)).toThrow();
    expect(() => assertPaise(-1)).toThrow();
    expect(() => assertPaise(100)).not.toThrow();
  });

  it('sums paise amounts', () => {
    expect(sumPaise([100, 200, 300])).toBe(600);
  });

  it('applies commission bps and rounds to the nearest paisa', () => {
    // 15% of 12000 paise = 1800 paise
    expect(applyBps(12_000, 1500)).toBe(1800);
    // 33.33% not representable exactly in bps; check rounding behaviour
    expect(applyBps(100, 3333)).toBe(33);
  });

  it('formats paise as a rupee string', () => {
    expect(paiseToRupeeString(13000)).toBe('130.00');
    expect(paiseToRupeeString(5)).toBe('0.05');
  });

  it('round-trips rupees to paise', () => {
    expect(rupeesToPaise(130)).toBe(13_000);
    expect(rupeesToPaise(10.5)).toBe(1050);
  });
});
