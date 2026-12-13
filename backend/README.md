# Nillu backend

Firebase backend for all five Nillu apps: website, driver, partner, attendant and admin. Firebase config files (firebase.json, .firebaserc) live at this level.

Status: structure only. No code has been written yet. Read `docs/architecture/Nillu_Backend_Build_Guide.pdf` before starting; it is the full spec.

Stack: Firebase (Auth, Firestore, Cloud Functions 2nd gen in TypeScript, Cloud Storage, Cloud Messaging, Hosting, App Check, Remote Config) with Razorpay for payments.

## Rules for this folder

1. Clients never write bookings, payments, inventory or payouts directly. Only Cloud Functions do.
2. Business rules live in `functions/src/domain` and have no Firebase imports.
3. Firestore access lives only in `functions/src/repositories`.
4. Types and enums shared with the front ends live in `shared/`.
5. Money is stored as whole paise (integers). Time is stored in UTC, shown in IST.
6. Secrets live in Google Secret Manager, never in this folder.

## Structure

```
backend/
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── api/
│   ├── flows/
│   ├── decisions/
│   ├── runbooks/
│   └── compliance/
├── firebase/
│   ├── firestore/
│   │   ├── rules/
│   │   └── indexes/
│   ├── storage/
│   │   └── rules/
│   ├── hosting/
│   ├── remote-config/
│   ├── app-check/
│   └── extensions/
├── functions/
│   ├── src/
│   │   ├── config/
│   │   ├── core/
│   │   │   ├── auth/
│   │   │   ├── errors/
│   │   │   ├── validation/
│   │   │   ├── logging/
│   │   │   ├── idempotency/
│   │   │   └── utils/
│   │   ├── domain/
│   │   │   ├── booking/
│   │   │   ├── pricing/
│   │   │   ├── inventory/
│   │   │   ├── passes/
│   │   │   ├── gate/
│   │   │   ├── payments/
│   │   │   ├── payouts/
│   │   │   ├── partners/
│   │   │   └── lots/
│   │   ├── repositories/
│   │   ├── services/
│   │   │   ├── razorpay/
│   │   │   ├── maps/
│   │   │   ├── messaging/
│   │   │   ├── email/
│   │   │   ├── push/
│   │   │   ├── anpr/
│   │   │   ├── storage/
│   │   │   └── invoices/
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   ├── driver/
│   │   │   ├── partner/
│   │   │   ├── attendant/
│   │   │   └── admin/
│   │   ├── webhooks/
│   │   │   ├── razorpay/
│   │   │   └── anpr/
│   │   ├── triggers/
│   │   │   ├── firestore/
│   │   │   ├── auth/
│   │   │   └── storage/
│   │   ├── scheduled/
│   │   ├── tasks/
│   │   └── types/
│   └── test/
│       ├── unit/
│       ├── integration/
│       └── fixtures/
├── firebase-tests/
│   ├── firestore/
│   └── storage/
├── shared/
│   ├── types/
│   ├── schemas/
│   └── constants/
├── sdk/
│   └── src/
│       ├── core/
│       ├── driver/
│       ├── partner/
│       ├── attendant/
│       └── admin/
├── seed/
│   ├── data/
│   └── scripts/
├── scripts/
│   ├── migrations/
│   ├── backfills/
│   └── admin-tools/
├── environments/
│   ├── dev/
│   ├── staging/
│   └── prod/
├── analytics/
│   └── bigquery/
│       ├── views/
│       └── scheduled-queries/
├── monitoring/
│   ├── alerts/
│   └── dashboards/
└── ci/
```
