/**
 * Types and enums shared between the backend and the front-end SDK.
 * Section 04 of the build guide: this folder imports nothing from the
 * rest of the backend and must never import Firebase.
 */

export type Role = 'driver' | 'partner' | 'attendant' | 'admin';

/** Admin scopes (Section 05): only `super` can grant roles. */
export type AdminScope = 'ops' | 'support' | 'finance' | 'super';

/** Partner membership role (Section 05 / 06). */
export type PartnerMemberRole = 'owner' | 'manager' | 'viewer';

export type VehicleType = 'car' | 'bike';

/** The six sectors a lot belongs to (Section 02). */
export type Sector = 'mall' | 'mlcp' | 'metro' | 'office' | 'apartment' | 'plot';

export type GateMode = 'qr' | 'anpr' | 'manual' | 'fastag';

export type LotStatus = 'draft' | 'pending_review' | 'live' | 'suspended' | 'rejected';

export type PartnerKycStatus = 'pending' | 'verified' | 'rejected';

export type PartnerStatus = 'onboarding' | 'active' | 'suspended';

/**
 * Booking state machine (Section 08, Figure 3). Only Cloud Functions ever
 * move a booking between these states, inside a transaction.
 */
export type BookingStatus =
  | 'HELD'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'COMPLETED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'NO_SHOW'
  | 'REFUNDED';

export type PaymentStatus = 'created' | 'captured' | 'failed' | 'refunded' | 'partially_refunded';

export type PassStatus = 'active' | 'expired' | 'revoked';

export type PassPlanKind = 'monthly' | 'event';

export type DeviceKind = 'anpr_camera' | 'fastag_reader';

export type GateDirection = 'in' | 'out';

export type GateSource = 'qr' | 'anpr' | 'manual';

export type DisputeType = 'overcharge' | 'no_entry' | 'damage' | 'other';

export type DisputeStatus = 'open' | 'investigating' | 'resolved' | 'rejected';

export type RefundReason =
  | 'driver_cancel'
  | 'partner_cancel'
  | 'no_show_waiver'
  | 'dispute'
  | 'support_goodwill'
  | 'auto_refund_unconfirmed';

export type CancelReason = 'driver' | 'partner' | 'system';

export type PayoutStatus = 'pending' | 'processing' | 'paid' | 'failed';

/** Money is always integer paise. Never a float. */
export type Paise = number;

/** ISO-8601 string with an explicit offset or `Z`; stored in Firestore as a UTC Timestamp. */
export type IsoDateTime = string;

export interface LatLng {
  lat: number;
  lng: number;
}

export interface PriceLine {
  label: string;
  amountPaise: Paise;
}

export interface PriceBreakdown {
  lines: PriceLine[];
  totalPaise: Paise;
}

/** Quote returned by `getQuote`, signed and short-lived (Section 08). */
export interface SignedQuote {
  quoteId: string;
  lotId: string;
  vehicleType: VehicleType;
  startAt: IsoDateTime;
  endAt: IsoDateTime;
  breakdown: PriceBreakdown;
  expiresAt: IsoDateTime;
  signature: string;
}

export const VEHICLE_TYPES: readonly VehicleType[] = ['car', 'bike'];
export const SECTORS: readonly Sector[] = ['mall', 'mlcp', 'metro', 'office', 'apartment', 'plot'];
export const GATE_MODES: readonly GateMode[] = ['qr', 'anpr', 'manual', 'fastag'];
export const ADMIN_SCOPES: readonly AdminScope[] = ['ops', 'support', 'finance', 'super'];
export const PARTNER_MEMBER_ROLES: readonly PartnerMemberRole[] = ['owner', 'manager', 'viewer'];

export const BOOKING_STATUSES: readonly BookingStatus[] = [
  'HELD',
  'CONFIRMED',
  'CHECKED_IN',
  'CHECKED_OUT',
  'COMPLETED',
  'EXPIRED',
  'CANCELLED',
  'NO_SHOW',
  'REFUNDED',
];
