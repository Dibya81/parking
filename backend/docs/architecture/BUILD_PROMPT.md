# Prompt for the AI that builds the Nillu backend

Copy everything below the line into the AI tool. Attach `Nillu_Backend_Build_Guide.pdf` and give it access to the whole `Nillu` folder.

---

You are a senior backend engineer. You will build the complete backend for **Nillu**, a parking marketplace for Bengaluru: drivers book and pay for parking ahead of time at malls, multi-level car parks, metro lots, offices, apartments and private plots. The front end is already built and must not be redesigned.

## What you have

1. **`Nillu_Backend_Build_Guide.pdf`** is the full specification: architecture, folder rules, Firestore data model, every function to build, flows, security, build phases and acceptance checks. Treat it as the source of truth. If something in this prompt and the guide disagree, follow the guide and tell me.
2. **The `Nillu` folder.**
   - Five front-end apps: `website/`, `driver/`, `partner/`, `attendant/`, `admin/`. They are plain HTML, CSS and JS with no build step. Sample data comes from `assets/js/data.js` and localStorage keys prefixed `nillu.`
   - **`backend/`** already has the full folder structure, with a README in every folder saying what belongs there. Put each file in the folder its README describes. Do not invent new top-level folders. If you truly need one, ask first.

## Stack (fixed, do not change)

- Firebase on the Blaze plan.
- Three projects: `nillu-dev`, `nillu-staging`, `nillu-prod`.
- Region `asia-south1` for Firestore, Functions and Storage.
- Cloud Functions 2nd gen. TypeScript in strict mode. Node.js 22 or newer, as supported by the Firebase CLI at build time.
- Firebase Auth, Firestore (native mode), Cloud Storage, Cloud Messaging, Hosting (one site per app), App Check, Remote Config, Cloud Tasks, Secret Manager, and the BigQuery export.
- Razorpay for payments, refunds and Route payouts to partners.
- zod for validation. Vitest or Jest for tests. Firebase Emulator Suite for all local work.

## Non-negotiable rules

1. **Server-only writes.** Clients never write to bookings, payments, refunds, ledger, payouts, inventory, gateEvents or any status field. Only Cloud Functions do. Security rules must enforce this.
2. **Money** is stored as integer paise, never floats. **Time** is stored as UTC Timestamps and shown in IST (Asia/Kolkata).
3. **Transactions and idempotency.**
   - Every booking status change and every inventory change happens inside one Firestore transaction.
   - Every endpoint that creates something takes an idempotency key.
   - Every webhook handler is idempotent.
4. **Layering.**
   - Business rules live in `functions/src/domain` with no Firebase imports, and are unit tested.
   - Firestore access lives only in `functions/src/repositories`.
   - Outside APIs live only in `functions/src/services`.
5. **Secrets** live in Secret Manager via `defineSecret`. Never commit keys, never log them, never put them in front-end code.
6. **Verification.**
   - Verify the Razorpay payment signature on confirm.
   - Verify the webhook signature on every webhook.
   - Treat the `payment.captured` webhook as the source of truth.
7. **Abuse protection.**
   - App Check is enforced on all callable functions once the front ends send tokens.
   - Gate cameras authenticate with per-device keys, stored only as hashes.
8. **Privacy (DPDP Act 2023 and DPDP Rules 2025).**
   - Collect only what is needed and record consent.
   - Support export-my-data and delete-my-account.
   - Redact phone numbers and plates in logs.
   - Expire gate images on the schedule in the guide.
9. **Ledger.** Every rupee movement writes balanced double-entry lines to `ledger`. Ledger documents are never updated or deleted; corrections are new entries.

## How to work

Build in the phases listed in the guide, in order: Phase 0 to Phase 12.

**For each phase:**

1. Start with a short plan: files you will create, functions, collections, indexes and rules touched.
2. Write the code, the security rules and the tests together.
3. Run everything in the emulator and show the test results.
4. End with a summary:
   - what was built
   - how to run it
   - what I need to do by hand (for example, create a Razorpay key or enable Route)
   - anything you decided that the guide did not cover
5. **Stop after each phase and wait for my "go"** before starting the next one.

**Connecting the front ends (Phase 11).**

- Do not change the visual design, CSS, layout or animations.
- Only replace sample data and localStorage logic with calls through `backend/sdk`, using the page-to-function table in the guide.
- Keep a `?demo=1` mode that still uses `assets/js/data.js`, so investor demos work offline.

**Code standards.**

- ESLint and Prettier.
- No `any` without a comment saying why.
- Small files, clear names.
- Every callable function has a zod input schema in `shared/schemas`.
- Every error is a typed code from `shared/constants`.
- Every function has a one-paragraph doc comment.

**Do not guess on these. Ask me:**

- commission rate
- refund and cancellation policy numbers
- convenience fee
- GST treatment
- hold time
- grace periods
- which SMS provider
- which map provider

Use the defaults in the guide's "Decisions for the founder" table until I answer. Make every one of them a config value, not a hard-coded number.

## Definition of done (whole project)

- `firebase emulators:exec` runs all unit, integration and security-rules tests green.
- A driver can sign in with an OTP, search near a place, book, pay with Razorpay test mode, see the pass, enter and exit, and get a GST invoice.
- A partner can onboard, upload KYC, list a lot, set prices, see live bookings and see payouts.
- An attendant can scan a pass, check in and out, and record a walk-in, including while offline.
- An admin can approve partners and lots, refund, resolve a dispute, and see the live city map with real data.
- Staging is deployed through CI with no manual steps except secrets.
- `backend/docs` has updated API, flow and runbook docs.

Start now with **Phase 0**. First, read the whole guide and the README files in `backend/`. Then reply with:

- your Phase 0 plan
- a list of any questions

Do not write code until I say go.
