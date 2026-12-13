import { defineSecret } from 'firebase-functions/params';

/** Cloud Functions and Firestore region, fixed per the build guide (Section 03). */
export const REGION = 'asia-south1';

/**
 * True when running under `firebase emulators:*`. `FUNCTIONS_EMULATOR` is
 * only set by the Functions Framework process itself (a real HTTP call
 * into the emulator); integration tests invoke a callable's handler
 * directly in-process instead, so also check for the Firestore emulator
 * host var, which `firebase emulators:exec` sets for every child process.
 */
export const isEmulator =
  process.env.FUNCTIONS_EMULATOR === 'true' || !!process.env.FIRESTORE_EMULATOR_HOST;

/**
 * Section 11: "Start in monitor mode, then enforce on all callable
 * functions... once all five apps send tokens." Flipped to true in
 * Phase 10 once the front ends (Phase 11) actually send App Check tokens;
 * enforcing earlier would lock out the emulator-based test suite.
 */
export const enforceAppCheck = false;

// Secret Manager-backed values (Section 11). Never read directly from
// process.env outside the emulator; always go through these.
export const razorpayKeyId = defineSecret('RAZORPAY_KEY_ID');
export const razorpayKeySecret = defineSecret('RAZORPAY_KEY_SECRET');
export const razorpayWebhookSecret = defineSecret('RAZORPAY_WEBHOOK_SECRET');
export const passSigningPrivateKey = defineSecret('PASS_SIGNING_PRIVATE_KEY');
export const devicePepper = defineSecret('DEVICE_KEY_PEPPER');
export const smsApiKey = defineSecret('MSG91_API_KEY');
export const mapsApiKey = defineSecret('MAPS_API_KEY');
/** HMAC key for signing getQuote's short-lived quotes (Section 08). */
export const quoteSigningSecret = defineSecret('QUOTE_SIGNING_SECRET');

/**
 * Policy defaults from Section 14 ("Decisions for the founder"). Every one
 * of these is a config value, never a hard-coded number in domain logic.
 * Per-partner or per-lot overrides live on their own documents; these are
 * only the fallback when no override is set. Until the founder confirms
 * otherwise, these are the guide's defaults.
 */
export const policyDefaults = {
  /** Nillu commission on the parking charge, in basis points. */
  commissionBps: 1500,
  /** Driver convenience fee per booking, in paise. */
  convenienceFeePaise: 1000,
  /** Minutes a HELD booking keeps its inventory before payment must land. */
  holdMinutes: 10,
  /** Minutes after start with no check-in before a booking is a no-show. */
  noShowGraceMinutes: 30,
  /** Minutes after end before overstay dues start accruing. */
  overstayGraceMinutes: 10,
  cancellation: {
    /** Minutes before start: full refund of the parking charge if cancelled earlier than this. */
    fullRefundBeforeMinutes: 30,
    /** Refund share (bps of the parking charge) for a cancellation inside fullRefundBeforeMinutes but before start. */
    partialRefundBps: 5000,
  },
  /** Default bookable share of a lot's capacity, in basis points, before a partner sets their own. */
  defaultBookableShareBps: 3000,
  /** Admin support-scope refund ceiling without a finance approval, in paise. */
  supportRefundLimitPaise: 50_000,
  /** Idempotency key TTL, in hours. */
  idempotencyTtlHours: 24,
  /** How long a signed getQuote result stays valid for createBooking, in minutes. */
  quoteTtlMinutes: 5,
  /** Longest booking duration getQuote/createBooking will price, in minutes. */
  maxBookingDurationMinutes: 30 * 24 * 60,
} as const;

export type PolicyDefaults = typeof policyDefaults;
