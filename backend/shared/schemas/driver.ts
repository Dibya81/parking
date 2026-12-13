import { z } from 'zod';
import {
  idSchema,
  idempotencyKeySchema,
  isoDateTimeSchema,
  latLngSchema,
  paiseSchema,
  plateInputSchema,
  signedQuoteSchema,
  vehicleTypeSchema,
} from './common';

export const searchLotsSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    radiusM: z.number().int().min(100).max(20_000),
    startAt: isoDateTimeSchema,
    endAt: isoDateTimeSchema,
    vehicleType: vehicleTypeSchema,
    sector: z.string().optional(),
  })
  .strict();

export const getLotSchema = z
  .object({
    lotId: idSchema,
    startAt: isoDateTimeSchema.optional(),
    endAt: isoDateTimeSchema.optional(),
  })
  .strict();

export const getQuoteSchema = z
  .object({
    lotId: idSchema,
    vehicleType: vehicleTypeSchema,
    startAt: isoDateTimeSchema,
    endAt: isoDateTimeSchema,
    promoCode: z.string().max(40).optional(),
  })
  .strict();

export const createBookingSchema = z
  .object({
    quote: signedQuoteSchema,
    vehicleId: idSchema.optional(),
    plate: plateInputSchema.optional(),
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export const confirmPaymentSchema = z
  .object({
    bookingId: idSchema,
    razorpayOrderId: z.string().min(1),
    razorpayPaymentId: z.string().min(1),
    razorpaySignature: z.string().min(1),
  })
  .strict();

export const extendBookingSchema = z
  .object({
    bookingId: idSchema,
    newEndAt: isoDateTimeSchema,
  })
  .strict();

export const confirmExtensionPaymentSchema = z
  .object({
    bookingId: idSchema,
    razorpayOrderId: z.string().min(1),
    razorpayPaymentId: z.string().min(1),
    razorpaySignature: z.string().min(1),
  })
  .strict();

export const cancelBookingSchema = z
  .object({
    bookingId: idSchema,
    reason: z.string().max(300).optional(),
  })
  .strict();

export const getPassSchema = z.object({ bookingId: idSchema }).strict();

export const addVehicleSchema = z
  .object({
    type: z.enum(['car', 'bike']),
    plate: plateInputSchema,
    label: z.string().max(40).optional(),
  })
  .strict();

export const removeVehicleSchema = z.object({ vehicleId: idSchema }).strict();

export const buyPassSchema = z
  .object({
    lotId: idSchema,
    planId: idSchema,
    vehicleId: idSchema,
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export const rateBookingSchema = z
  .object({
    bookingId: idSchema,
    stars: z.number().int().min(1).max(5),
    text: z.string().max(1000).optional(),
  })
  .strict();

export const raiseDisputeSchema = z
  .object({
    bookingId: idSchema,
    type: z.enum(['overcharge', 'no_entry', 'damage', 'other']),
    message: z.string().min(1).max(2000),
  })
  .strict();

// Re-exported for callers that want the literal LatLng shape too.
export { latLngSchema, paiseSchema };
