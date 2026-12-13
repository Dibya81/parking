import { z } from 'zod';
import { idSchema, plateInputSchema, vehicleTypeSchema } from './common';

export const openShiftSchema = z
  .object({
    lotId: idSchema,
    openingFloat: z.number().int().min(0).optional(),
  })
  .strict();

export const closeShiftSchema = z
  .object({
    shiftId: idSchema,
    closingFloat: z.number().int().min(0).optional(),
  })
  .strict();

export const scanPassSchema = z.object({ token: z.string().min(10) }).strict();

export const checkInSchema = z
  .object({
    bookingId: idSchema.optional(),
    plate: plateInputSchema.optional(),
    clientEventId: z.string().min(1).optional(),
  })
  .strict()
  .refine((v) => v.bookingId !== undefined || v.plate !== undefined, {
    message: 'bookingId or plate is required',
  });

export const checkOutSchema = checkInSchema;

export const lookupPlateSchema = z.object({ lotId: idSchema, plate: plateInputSchema }).strict();

export const recordWalkInSchema = z
  .object({
    lotId: idSchema,
    plate: plateInputSchema,
    vehicleType: vehicleTypeSchema,
    paidBy: z.enum(['cash', 'upi']).optional(),
  })
  .strict();

export const closeWalkInSchema = z
  .object({
    walkInId: idSchema,
    amountPaise: z.number().int().min(0),
    paidBy: z.enum(['cash', 'upi']),
  })
  .strict();

const offlineEventSchema = z.object({
  clientEventId: z.string().min(1),
  kind: z.enum(['check_in', 'check_out']),
  bookingId: idSchema.optional(),
  plate: plateInputSchema.optional(),
  occurredAt: z.string(),
});

export const syncOfflineQueueSchema = z
  .object({
    events: z.array(offlineEventSchema).min(1).max(200),
  })
  .strict();
