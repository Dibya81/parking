import { HttpsError, type FunctionsErrorCode } from 'firebase-functions/v2/https';
import { ERROR_CODES, type ErrorCode } from '../../../../shared/constants/errors';

/** Maps our error codes to the gRPC-style codes `HttpsError` expects. */
const HTTPS_STATUS: Record<ErrorCode, FunctionsErrorCode> = {
  VALIDATION_ERROR: 'invalid-argument',
  NOT_FOUND: 'not-found',
  FORBIDDEN: 'permission-denied',
  UNAUTHENTICATED: 'unauthenticated',
  RATE_LIMITED: 'resource-exhausted',
  IDEMPOTENCY_CONFLICT: 'already-exists',
  INTERNAL: 'internal',
  NOT_AVAILABLE: 'failed-precondition',
  HOLD_EXPIRED: 'failed-precondition',
  BOOKING_NOT_HELD: 'failed-precondition',
  QUOTE_EXPIRED: 'failed-precondition',
  INVALID_STATE_TRANSITION: 'failed-precondition',
  TOO_MANY_ACTIVE_HOLDS: 'resource-exhausted',
  CLOSURE_CONFLICT: 'failed-precondition',
  PAYMENT_MISMATCH: 'failed-precondition',
  PAYMENT_ALREADY_CONFIRMED: 'already-exists',
  SIGNATURE_INVALID: 'permission-denied',
  REFUND_FAILED: 'internal',
  REFUND_LIMIT_EXCEEDED: 'permission-denied',
  PASS_INVALID: 'failed-precondition',
  PASS_EXPIRED: 'failed-precondition',
  DEVICE_UNAUTHORIZED: 'permission-denied',
  GATE_EVENT_DUPLICATE: 'already-exists',
  KYC_INCOMPLETE: 'failed-precondition',
  PARTNER_SUSPENDED: 'permission-denied',
  LOT_NOT_LIVE: 'failed-precondition',
  SUSPENDED: 'permission-denied',
  INSUFFICIENT_SCOPE: 'permission-denied',
  ALREADY_MEMBER: 'already-exists',
};

/**
 * The only error type domain/api code should throw. Carries a typed code
 * from `shared/constants` so the front end can switch on it, plus an
 * optional details bag for debugging (never secrets, never raw payment data).
 */
export class NilluError extends Error {
  readonly code: ErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'NilluError';
    this.code = code;
    this.details = details;
  }

  toHttpsError(): HttpsError {
    return new HttpsError(HTTPS_STATUS[this.code], this.message, {
      code: this.code,
      ...this.details,
    });
  }
}

export function notFound(what: string): NilluError {
  return new NilluError(ERROR_CODES.NOT_FOUND, `${what} not found`);
}

export function forbidden(message = 'Not allowed'): NilluError {
  return new NilluError(ERROR_CODES.FORBIDDEN, message);
}

export { ERROR_CODES };
export type { ErrorCode };
