import { describe, expect, it } from 'vitest';
import { canTransitionPartner } from '../../../src/domain/partners/status';

describe('partner status transitions', () => {
  it('allows onboarding -> active and active <-> suspended', () => {
    expect(canTransitionPartner('onboarding', 'active')).toBe(true);
    expect(canTransitionPartner('active', 'suspended')).toBe(true);
    expect(canTransitionPartner('suspended', 'active')).toBe(true);
  });

  it('blocks onboarding straight to suspended', () => {
    expect(canTransitionPartner('onboarding', 'suspended')).toBe(false);
  });
});
