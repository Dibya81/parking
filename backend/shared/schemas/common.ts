import { z } from 'zod';

/** Integer paise. Never a float; enforced here so no caller can slip a rupee float through. */
export const paiseSchema = z.number().int().min(0).max(100_000_000);

/** Firestore document id / random id. */
export const idSchema = z.string().min(1).max(200);

/** Idempotency key every creating endpoint must send (Section 11). */
export const idempotencyKeySchema = z.string().min(8).max(128);

/** ISO-8601 timestamp string, validated by actually parsing it. */
export const isoDateTimeSchema = z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
  message: 'must be a valid ISO-8601 date-time',
});

export const vehicleTypeSchema = z.enum(['car', 'bike']);

export const sectorSchema = z.enum(['mall', 'mlcp', 'metro', 'office', 'apartment', 'plot']);

export const gateModeSchema = z.enum(['qr', 'anpr', 'manual', 'fastag']);

export const deviceKindSchema = z.enum(['anpr_camera', 'fastag_reader']);

export const latLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

/** Indian vehicle plate as typed by a human, e.g. "KA 05 MX 2291". Normalised downstream. */
export const plateInputSchema = z
  .string()
  .min(4)
  .max(16)
  .regex(/^[A-Za-z0-9 -]+$/, 'plate may only contain letters, digits, spaces and hyphens');

export const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

const priceLineSchema = z.object({ label: z.string(), amountPaise: paiseSchema }).strict();

export const priceBreakdownSchema = z
  .object({ lines: z.array(priceLineSchema), totalPaise: paiseSchema })
  .strict();

/**
 * getQuote returns this whole, signed object (Section 08: quotes are a
 * stateless signed token, never persisted). createBooking must receive it
 * back in full so the server can re-verify the signature without a lookup.
 */
export const signedQuoteSchema = z
  .object({
    quoteId: idSchema,
    lotId: idSchema,
    vehicleType: vehicleTypeSchema,
    startAt: isoDateTimeSchema,
    endAt: isoDateTimeSchema,
    breakdown: priceBreakdownSchema,
    expiresAt: isoDateTimeSchema,
    signature: z.string().min(1),
  })
  .strict();
