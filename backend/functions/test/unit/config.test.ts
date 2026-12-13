import { describe, expect, it } from 'vitest';
import { REGION, policyDefaults } from '../../src/config';

describe('config', () => {
  it('pins the Firebase region to asia-south1', () => {
    expect(REGION).toBe('asia-south1');
  });

  it('exposes policy defaults as plain config, not hard-coded in domain code', () => {
    expect(policyDefaults.commissionBps).toBe(1500);
    expect(policyDefaults.holdMinutes).toBe(10);
    expect(Number.isInteger(policyDefaults.convenienceFeePaise)).toBe(true);
  });
});
