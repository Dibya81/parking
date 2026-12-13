import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import type { SecretParam } from 'firebase-functions/params';
import type { ZodType, z } from 'zod';
import { REGION, enforceAppCheck } from '../../config';
import { ERROR_CODES, NilluError } from '../errors';

interface CallableOptions {
  /** Defaults to true: nearly every callable in the API catalogue requires sign-in. */
  requireAuth?: boolean;
  /** Secret Manager params this function needs at runtime (Section 11). */
  secrets?: SecretParam[];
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

  // `firebase-functions`' options encoding breaks if `secrets` is present
  // with value `undefined` (as opposed to simply absent) -- only include
  // the key at all when there is something to put in it.
  return onCall(
    { region: REGION, enforceAppCheck, ...(options.secrets ? { secrets: options.secrets } : {}) },
    async (request: CallableRequest<unknown>) => {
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
    },
  );
}
