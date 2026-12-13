import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import type { ZodType, z } from 'zod';
import { REGION, enforceAppCheck } from '../../config';
import { ERROR_CODES, NilluError } from '../errors';

interface CallableOptions {
  /** Defaults to true: nearly every callable in the API catalogue requires sign-in. */
  requireAuth?: boolean;
}

/**
 * Wraps `onCall` with the plumbing every function in the API catalogue
 * needs (Section 07): validate `request.data` against a zod schema from
 * `shared/schemas`, require sign-in unless told otherwise, and map any
 * `NilluError` (or unexpected error) to a typed `HttpsError`.
 */
export function defineCallable<Schema extends ZodType, Result>(
  schema: Schema,
  handler: (data: z.infer<Schema>, request: CallableRequest<z.infer<Schema>>) => Promise<Result>,
  options: CallableOptions = {},
) {
  const requireAuth = options.requireAuth ?? true;

  return onCall({ region: REGION, enforceAppCheck }, async (request: CallableRequest<unknown>) => {
    if (requireAuth && !request.auth) {
      throw new NilluError(ERROR_CODES.UNAUTHENTICATED, 'Sign-in required').toHttpsError();
    }

    const parsed = schema.safeParse(request.data);
    if (!parsed.success) {
      throw new NilluError(
        ERROR_CODES.VALIDATION_ERROR,
        parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      ).toHttpsError();
    }

    try {
      return await handler(parsed.data, request as CallableRequest<z.infer<Schema>>);
    } catch (err) {
      if (err instanceof NilluError) throw err.toHttpsError();
      if (err instanceof HttpsError) throw err;
      console.error(err);
      throw new NilluError(ERROR_CODES.INTERNAL, 'Internal error').toHttpsError();
    }
  });
}
