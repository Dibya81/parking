import { z } from 'zod';

/** `bootstrapSession` takes no input: the caller is identified by their auth token. */
export const bootstrapSessionSchema = z.object({}).strict();

export const updateProfileSchema = z
  .object({
    name: z.string().min(1).max(120).optional(),
    email: z.string().email().optional(),
  })
  .strict();

export const recordConsentSchema = z
  .object({
    purpose: z.string().min(1).max(80),
    version: z.string().min(1).max(20),
  })
  .strict();

export const exportMyDataSchema = z.object({}).strict();
export const deleteMyAccountSchema = z.object({}).strict();
