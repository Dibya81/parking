import { z } from 'zod';
import { deviceKindSchema, gateModeSchema, idSchema, paiseSchema, sectorSchema, vehicleTypeSchema } from './common';

export const startOnboardingSchema = z
  .object({
    legalName: z.string().min(2).max(200),
    sector: sectorSchema,
    contact: z.object({
      name: z.string().min(1).max(120),
      phone: z.string().min(8).max(16),
      email: z.string().email().optional(),
    }),
  })
  .strict();

export const getKycUploadUrlSchema = z
  .object({
    partnerId: idSchema,
    fileName: z.string().min(1).max(200),
    contentType: z.enum(['application/pdf', 'image/jpeg']),
  })
  .strict();

export const submitKycSchema = z
  .object({
    partnerId: idSchema,
    pan: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'invalid PAN format'),
    gstin: z
      .string()
      .regex(/^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]{3}$/, 'invalid GSTIN format')
      .optional(),
    payout: z.union([
      z.object({ kind: z.literal('bank'), accountNumber: z.string().min(4), ifsc: z.string().length(11) }),
      z.object({ kind: z.literal('upi'), vpa: z.string().min(3) }),
    ]),
    filePaths: z.array(z.string().min(1)).min(1).max(20),
  })
  .strict();

const hoursSchema = z.object({ open: z.string(), close: z.string() });
const capacitySchema = z.object({ car: z.number().int().min(0), bike: z.number().int().min(0) });

export const createLotSchema = z
  .object({
    partnerId: idSchema,
    name: z.string().min(2).max(200),
    address: z.string().min(2).max(300),
    geo: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
    sector: sectorSchema,
    capacity: capacitySchema,
    bookableShareBps: z.number().int().min(0).max(10_000).optional(),
    hours: hoursSchema,
    gateMode: gateModeSchema,
    covered: z.boolean().optional(),
    ev: z.boolean().optional(),
  })
  .strict();

export const updateLotSchema = createLotSchema.partial().extend({ lotId: idSchema }).strict();

export const submitLotForReviewSchema = z.object({ lotId: idSchema }).strict();

const rateSlabSchema = z.object({
  firstBlockMinutes: z.number().int().min(1),
  firstBlockPaise: paiseSchema,
  perHourPaise: paiseSchema,
  dailyCapPaise: paiseSchema,
  daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
  timeWindow: hoursSchema.optional(),
});

export const setPricingSchema = z
  .object({
    lotId: idSchema,
    rules: z.array(
      z.object({
        vehicleType: vehicleTypeSchema,
        slab: rateSlabSchema,
      }),
    ),
  })
  .strict();

export const setClosureSchema = z
  .object({
    lotId: idSchema,
    from: z.string(),
    to: z.string(),
    reason: z.string().min(1).max(300),
    force: z.boolean().optional(),
  })
  .strict();

export const inviteMemberSchema = z
  .object({
    partnerId: idSchema,
    phoneOrEmail: z.string().min(3),
    role: z.enum(['owner', 'manager', 'viewer']),
  })
  .strict();

export const removeMemberSchema = z.object({ partnerId: idSchema, uid: idSchema }).strict();

export const inviteAttendantSchema = z
  .object({
    phone: z.string().min(8).max(16),
    lotIds: z.array(idSchema).min(1),
  })
  .strict();

export const removeAttendantSchema = z.object({ uid: idSchema }).strict();

export const registerDeviceSchema = z
  .object({
    lotId: idSchema,
    vendor: z.string().min(1).max(80),
    kind: deviceKindSchema,
  })
  .strict();

export const rotateDeviceKeySchema = z.object({ deviceId: idSchema }).strict();

export const createPassPlanSchema = z
  .object({
    lotId: idSchema,
    vehicleType: vehicleTypeSchema,
    pricePaise: paiseSchema,
    days: z.number().int().min(1).max(366),
  })
  .strict();

export const getStatementSchema = z
  .object({
    partnerId: idSchema,
    month: z.string().regex(/^\d{4}-\d{2}$/, 'month must be YYYY-MM'),
  })
  .strict();
