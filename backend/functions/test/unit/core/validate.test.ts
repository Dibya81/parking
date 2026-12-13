import { describe, expect, it } from 'vitest';
import { isAllowedPhoneNumber, isDisposableEmail } from '../../../src/core/auth/validate';

describe('validate', () => {
  it('allows Indian phone numbers and numbers omitted entirely', () => {
    expect(isAllowedPhoneNumber('+919876543210')).toBe(true);
    expect(isAllowedPhoneNumber(undefined)).toBe(true);
  });

  it('rejects non-Indian phone numbers', () => {
    expect(isAllowedPhoneNumber('+14155552671')).toBe(false);
  });

  it('flags known disposable email domains, case-insensitively', () => {
    expect(isDisposableEmail('foo@Mailinator.com')).toBe(true);
    expect(isDisposableEmail('foo@gmail.com')).toBe(false);
    expect(isDisposableEmail(undefined)).toBe(false);
  });
});
