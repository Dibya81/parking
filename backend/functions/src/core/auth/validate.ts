/**
 * Pure validation rules applied by the `beforeUserCreated` blocking
 * function (Section 05). Kept framework-free so they are unit-testable
 * without the Auth emulator.
 */

const ALLOWED_PHONE_PREFIX = '+91';

/** Known disposable-email domains. Extend via config, not by editing domain logic elsewhere. */
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'getnada.com',
]);

/** Nillu serves Bengaluru only at launch: only Indian phone numbers are accepted. */
export function isAllowedPhoneNumber(phone: string | undefined): boolean {
  if (!phone) return true;
  return phone.startsWith(ALLOWED_PHONE_PREFIX);
}

export function isDisposableEmail(email: string | undefined): boolean {
  if (!email) return false;
  const domain = email.split('@')[1]?.toLowerCase();
  return domain !== undefined && DISPOSABLE_EMAIL_DOMAINS.has(domain);
}
