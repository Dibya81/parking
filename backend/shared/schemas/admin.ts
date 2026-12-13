import { z } from 'zod';
import { idSchema } from './common';

export const reviewPartnerSchema = z
  .object({
    partnerId: idSchema,
    decision: z.enum(['approve', 'reject']),
    note: z.string().max(500).optional(),
  })
  .strict();

export const reviewLotSchema = z
  .object({
    lotId: idSchema,
    decision: z.enum(['approve', 'reject']),
    note: z.string().max(500).optional(),
  })
  .strict();

export const suspendLotSchema = z.object({ lotId: idSchema, reason: z.string().min(1).max(500) }).strict();
export const suspendUserSchema = z.object({ uid: idSchema, reason: z.string().min(1).max(500) }).strict();

export const issueRefundSchema = z
  .object({
    paymentId: idSchema,
    amountPaise: z.number().int().min(1),
    reason: z.string().min(1).max(500),
  })
  .strict();

export const resolveDisputeSchema = z
  .object({
    disputeId: idSchema,
    outcome: z.enum(['upheld', 'rejected']),
    refundPaise: z.number().int().min(0).optional(),
  })
  .strict();

export const setUserRoleSchema = z
  .object({
    uid: idSchema,
    role: z.enum(['driver', 'partner', 'attendant', 'admin']),
    scopes: z.array(z.enum(['ops', 'support', 'finance', 'super'])).optional(),
  })
  .strict();

const ledgerLineSchema = z.object({
  account: z.string().min(1),
  direction: z.enum(['debit', 'credit']),
  amountPaise: z.number().int().min(1),
});

export const adjustLedgerSchema = z
  .object({
    lines: z.array(ledgerLineSchema).min(2),
    reason: z.string().min(1).max(500),
  })
  .strict()
  .refine(
    (v) => {
      const debits = v.lines
        .filter((l) => l.direction === 'debit')
        .reduce((s, l) => s + l.amountPaise, 0);
      const credits = v.lines
        .filter((l) => l.direction === 'credit')
        .reduce((s, l) => s + l.amountPaise, 0);
      return debits === credits;
    },
    { message: 'ledger lines must balance: debits must equal credits' },
  );

export const retryPayoutSchema = z.object({ payoutId: idSchema }).strict();
