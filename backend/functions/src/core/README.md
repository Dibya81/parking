# core

Shared plumbing used by every module.

## Folders

- `auth/` — Role and claim guards: requireRole, requirePartnerMember, requireAdmin.
- `errors/` — Standard error codes and the mapping to HttpsError.
- `validation/` — Input validation helpers (zod) shared by all endpoints.
- `logging/` — Structured logger with request id, uid and PII redaction.
- `idempotency/` — Idempotency keys so retried requests never double-book or double-charge.
- `utils/` — Small pure helpers: money in paise, IST time, ids, geohash.
