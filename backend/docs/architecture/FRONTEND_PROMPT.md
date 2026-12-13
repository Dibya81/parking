# Prompt for the AI that connects the Nillu front end to the backend

Use this **after** the backend is built and deployed to staging, following `Nillu_Backend_Build_Guide.pdf`. Copy everything below the line into the AI tool. Attach the build guide PDF and give the AI access to the whole `Nillu` folder.

---

You are a senior front-end engineer. Your job is to connect the existing **Nillu** front end to the finished Firebase backend, so that every page works with real data instead of sample data. Nillu is a parking marketplace for Bengaluru: drivers book and pay for parking ahead of time, and owners list their lots.

The design is final. **You are wiring, not redesigning.**

## What you have

1. **`Nillu_Backend_Build_Guide.pdf`.** The backend spec. Read the whole thing first. These sections matter most:
   - 05 Users, roles and sign-in
   - 06 Database
   - 07 API catalogue
   - 08–10 Booking, payment and gate flows
   - 11 Security
   - 15b Front-end pages → backend (your main checklist)
2. **The front end.** Plain HTML, CSS and JavaScript with no build step:
   - `website/`: `index.html` (landing page with a Three.js 3D story in `world.js`), `business.html` (for owners)
   - `driver/`: `index`, `results`, `lot`, `checkout`, `pass`, `bookings`, `passes`, `profile`, and `driver.js`
   - `partner/`: `index` (dashboard), `bookings`, `pricing`, `passes`, `gates`, `reports`, `payouts`, `host` (app for private owners), and `partner.js`
   - `attendant/index.html`: one app with five views: home, scan, exit, walk-in, shift
   - `admin/`: `index` (city overview with a live MapLibre map of Bengaluru, street and satellite views), `partners`, `lots`, `support`, `finance`
   - Shared files:
     - `assets/css/base.css`, `console.css`, `phone.css` (the design system)
     - `assets/js/app.js` (helpers, toasts, reveals, service-worker registration)
     - `assets/js/data.js` (sample data in `window.NILLU_DATA`)
     - `assets/vendor/` (three.js, maplibre)
     - `sw.js` and a `manifest.webmanifest` per app
   - Sample state lives in localStorage keys starting with `nillu.`
3. **`backend/`.** The finished backend:
   - `backend/shared` has the types, enums, zod schemas and error codes.
   - `backend/sdk` is the typed client the front end must use.
   - Read `backend/docs/api` and the README files.
4. **Staging.** A Firebase project `nillu-staging` with the backend deployed, Razorpay in test mode, and seed data matching the demo data. I will give you the web config and the App Check site key.

## Rules you must not break

1. **No visual changes.** Do not change layout, spacing, colours, fonts, copy tone, animations, the 3D scene or the map styling.
   - You may add loading, empty and error states, but build them only from existing classes and patterns.
   - If a real-data case needs a new UI element (for example an OTP input or a "payment failed" message), copy the style of the nearest existing element and list it in your report.
2. **All backend access goes through `backend/sdk`.** Pages never call `firebase.*`, Firestore or Functions directly.
   - Build the SDK into one ES module, `assets/js/nillu-sdk.js` (esbuild, committed to the repo). Pages load it with `<script type="module">`.
   - Bundle or vendor the Firebase web SDK. No CDN at runtime, so the PWA and Capacitor builds keep working offline.
3. **Follow the backend's ownership of writes.** The front end never writes bookings, payments, inventory, prices, payouts or any status field. It calls the functions named in the guide.
   - Reads that a screen only displays use the SDK's live listeners. Always unsubscribe when leaving a page or view.
4. **Never compute money or availability in the browser.**
   - Prices come from `getQuote` and `getLot`.
   - Totals come from the server, as integer paise. Format them in the UI only (₹, Indian digit grouping).
   - Times come from the server as UTC. Show them in IST (Asia/Kolkata).
5. **Keep demo mode.** Adding `?demo=1` to any URL (remembered in `nillu.demo`) must keep the current behaviour exactly, using `assets/js/data.js` with no network. Investor demos depend on this.
   - Put all switching in one place in the SDK: a data-source adapter with a `live` and a `demo` implementation. No `if (demo)` scattered across pages.
6. **Security in the client.**
   - No secrets in front-end code.
   - Turn on App Check: reCAPTCHA Enterprise on web, with debug tokens only on localhost.
   - Never log phone numbers, plates, tokens or payment ids to the console in production builds.
7. **Errors.** Map every backend error code from `shared/constants` to a short, human message in the Nillu tone, for example "That spot just went. Here are 3 nearby." Never show raw error text.
   - Retry network failures with backoff.
   - Make create-style calls safe to retry by sending an idempotency key, as the guide requires.

## What to build, app by app

Use the page table in guide Section 15b as your checklist. The flows that must work end to end:

### Shared, first

1. **`backend/sdk`, bundled to `assets/js/nillu-sdk.js`.** It must handle:
   - Firebase init per environment: dev uses the emulator, plus staging and prod.
   - App Check.
   - Auth state.
   - A typed `call(name, input)` wrapper with zod validation.
   - Live listener helpers.
   - The error-code mapper.
   - The idempotency-key helper.
   - The demo adapter.
2. **Environment switch.** Pick the environment by hostname, with `localhost` going to the emulator. Allow an override with `?env=staging` for testing.
3. **Auth guard** per app. A page that needs sign-in sends the user to that app's sign-in view, then back to where they were. Roles come from custom claims:
   - Driver: phone OTP.
   - Partner: phone OTP or Google.
   - Attendant: phone OTP, and the number must already be invited by a partner.
   - Admin: Google plus a second factor.
   - Wrong role: show the existing "no access" pattern and a sign-out link.
4. **Service worker.**
   - Bump the cache to `nillu-v2`.
   - Never cache function calls, Firestore traffic or auth traffic.
   - Keep app-shell caching.
   - Show the existing toast when a new version is ready.

### Driver app

- **Home.** Use the real profile, vehicles and upcoming booking. Search goes to results with the place, time and vehicle type.
- **Results.** Call `searchLots`. Keep the list and map layout, including the desktop split view. Live availability is refreshed by re-querying every 30 s while visible, not polled in the background.
- **Lot.** Use `getLot` and `getQuote`. Changing hours re-quotes. The level availability bars come from the response.
- **Checkout:**
  1. Call `createBooking` with an idempotency key.
  2. Open Razorpay Standard Checkout with the order from the response.
  3. On success, call `confirmPayment`.
  4. Then listen to `bookings/{id}` and go to the pass page when the status is `CONFIRMED`.
  - Show the hold countdown from `holdExpiresAt`.
  - Handle these cases: payment cancelled, payment failed, hold expired, and paid-after-expiry (an automatic refund message).
- **Pass:**
  - Get the signed token with `getPass` and render it as the QR. Keep the moving element.
  - Run the timer from `endAt`.
  - Extend calls `extendBooking`, which opens checkout for the difference.
  - Cancel calls `cancelBooking` and shows the refund amount before confirming.
  - Cache the pass token so it works with no signal in a basement.
- **Bookings and passes:**
  - Live lists come from the SDK, using the queries in the guide.
  - Rate calls `rateBooking`.
  - "Something went wrong" calls `raiseDispute`.
  - Buy pass calls `buyPass`, then uses the same checkout flow.
- **Profile:**
  - Edit name and email with `updateProfile`.
  - Manage vehicles with `addVehicle` and `removeVehicle`. Validate Indian plates in the UI, but the backend has the final say.
  - Consent, "Download my data" (`exportMyData`) and "Delete account" (`deleteMyAccount`, with a confirm step).
  - Notification permission and the FCM token.

### Partner console (all sector modes) and host app

- **Onboarding:**
  1. Start with `startOnboarding`.
  2. Upload KYC files with `submitKyc`, using signed upload URLs from the SDK. Show progress, and accept PDF or JPG up to 10 MB.
  3. Create the lot with `createLot`, then submit it with `submitLotForReview`.
  - Show status: draft, pending review, live, rejected (with the note).
- **Dashboard:**
  - Live KPIs from the stats documents.
  - Floor plan and occupancy from `lots/{id}.live`.
  - Gate activity from `gateEvents`.
  - The bookings stream.
  - The sector-mode switch stays a UI preference stored in localStorage. It does not change data.
- **Pricing:**
  - Edit the rate card and save it with `setPricing`.
  - The chart uses real demand from stats.
  - Smart-rule toggles map to rule fields.
  - Blocking a day calls `setClosure`. If confirmed bookings clash, show the refund warning first.
- **Bookings, passes, gates and staff, reports, payouts:**
  - Each uses the reads and calls in 15b.
  - Device keys from `registerDevice` and `rotateDeviceKey` are shown **once**, with a copy button and a warning.
  - Team invites use `inviteMember` and `inviteAttendant`.
- **Permissions in the UI.** Hide or disable actions the member's role (owner, manager, viewer) cannot do. The backend still enforces this.

### Attendant app

- **Shift.** Use `openShift` and `closeShift`. The lot comes from the attendant's claims. If they have more than one lot, they pick one.
- **Scan:**
  - Scan the QR with the camera (BarcodeDetector, with a vendored JS fallback).
  - **Verify the Ed25519 signature offline** with the public key from the SDK, cached with its key id.
  - Show the result screen (green, yellow or red, as now).
  - Then call `checkIn` or `checkOut`.
- **Plate lookup and walk-ins.** Use `lookupPlate`, `recordWalkIn` and `closeWalkIn`. Collect dues with the payment link the backend returns.
- **Offline:**
  - Every action writes to an IndexedDB queue with a client event id and a timestamp.
  - Show the existing offline badge and the number of queued actions.
  - When back online, call `syncOfflineQueue` and show any conflicts for the attendant to resolve.
  - Test with the network turned off.

### Admin console

- **City overview:**
  - Feed the existing MapLibre map from real data: zones from `zones`, circle size from today's stats, and occupancy mode from `lots.live`.
  - The live blips and the "Live bookings" stream come from the bookings listener (latest 20).
  - Keep the street and satellite toggle and all styling.
- **Partner approvals and lots.** Use `reviewPartner`, `reviewLot` and `suspendLot`. Open KYC files through signed read URLs only.
- **Refunds and disputes.** Use `issueRefund` and `resolveDispute`. Respect the scope limits: support up to ₹500, finance for any amount. Show who did what, from the audit log.
- **Finance.** Payouts, `retryPayout`, and ledger summaries. `adjustLedger` needs the two-person flow described in the guide.
- **Admin-only setup.** Admin pages need a Google account with the admin claim and a second factor. Nothing in admin works for any other role.

### Website

- **Landing page.** The search bar opens the driver app results with the place and time filled in.
- **Lot preview.** Optional: a small public lot count from public lot data.
- **Owners page.** The earnings estimator stays client-side, as it is illustrative. The "Get started" lead form calls the unauthenticated `startOnboarding` lead variant, with a captcha.
- **Performance.** Do not load Firebase on the landing page until the user interacts with search, to keep it fast.

## Mobile apps later (keep this possible, don't build it yet)

Everything must keep working inside Capacitor for iOS and Android with no rewrite:

- No CDN scripts.
- Relative paths only.
- No `window.open` for payments: use Razorpay Checkout's handler.
- Auth goes through an SDK adapter so it can switch to `@capacitor-firebase/authentication`.
- Push goes through an adapter so it can switch to `@capacitor-firebase/messaging`.

Note any place where native will need different code.

## How to work

Work in these phases, in order. **Stop after each phase and wait for my "go".**

| Phase | Scope |
|---|---|
| F0 | **Audit.** List every place each page uses `NILLU_DATA` or localStorage, and the backend call or listener that replaces it. Flag any page whose needs are not covered by the backend API, and do not invent endpoints. Post the list and stop. |
| F1 | SDK bundle, environment switch, App Check, demo adapter, error mapper, service-worker update. |
| F2 | Sign-in and auth guards for all five apps. |
| F3 | Driver app, end to end, including Razorpay test payments. |
| F4 | Partner console and host app. |
| F5 | Attendant app, including the offline queue and offline QR verification. |
| F6 | Admin console, including the live map with real data. |
| F7 | Website hooks. |
| F8 | **Polish:** loading, empty and error states everywhere; push notifications; accessibility (focus order, labels, contrast already in the design); Lighthouse PWA and performance checks. |
| F9 | **Tests and handover:** Playwright end-to-end tests against the emulator, plus demo-mode tests. |

**For each phase:**

1. Start with a short plan: the files you will change and the calls and listeners per page.
2. Make the change, then run it against the **emulator**, then **staging**.
3. End with a report:
   - what changed
   - how to test it (exact clicks)
   - screenshots at 390 px phone width and 1440 px laptop width, so I can check nothing moved
   - any UI element you had to add
   - any backend gap you found

**Code standards.**

- Keep the existing plain-JS, no-framework style in pages.
- Put new logic in small, named modules.
- No inline secrets.
- No `console.log` left behind.
- Clean up every listener.

**If the backend is missing something a page needs, stop and tell me.** Name the page, the data and the call you would want. Do not work around it in the browser.

## Definition of done

- Every page in guide Section 15b works on staging with real data and **looks exactly as it did** (compare the before and after screenshots).
- **Driver:** a driver can complete the whole path: sign in → search → book → pay (Razorpay test) → pass → enter → exit → receipt.
- **Owners:** a partner can onboard and list a lot, and an admin can approve it.
- **Attendant:** can scan, check in and check out, including with the network off.
- **Admin:** the live map and booking stream update within 2 seconds of a new booking.
- **Demo mode:** `?demo=1` runs every page with no network, exactly as today.
- **Quality:** no secrets in the repo, and no console errors. Lighthouse PWA passes for the driver and attendant apps. Playwright tests are green in CI.
- **Docs:** `README.md` explains how to run against the emulator, staging and demo mode.

Start with **Phase F0**. Read the build guide, `backend/docs/api`, `backend/sdk` and every front-end page. Then reply with the audit table and your questions. Do not change any files until I say go.
