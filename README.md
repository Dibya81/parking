# Nillu — front-end demo

The clickable front end for all five Nillu apps, ready to show investors. No install, no server and no internet needed.

## How to open it

**Easiest:** double-click **`start.command`**. It starts a local server and opens http://localhost:5173. The Terminal window prints a second link for your phone (same Wi-Fi). Keep that window open while you demo.

Or, without a server:

1. Open the `Nillu` folder on your Desktop.
2. Double-click **`index.html`**. It opens in your browser as a launcher for all five apps.
3. Use full screen (Ctrl+Cmd+F in Chrome or Safari on Mac) for the best effect.

A small bar in the bottom-right corner of every page lets you jump between apps during the demo.

If the 3D scene on the landing page doesn't appear, open the page in Chrome. Everything else still works.

## What's inside

| Folder | App | Pages |
|---|---|---|
| `website/` | Public website | `index.html` (landing page with the 3D story), `business.html` (for parking owners) |
| `driver/` | Driver app (phone) | Home, Map results, Lot, Checkout, Live pass, Bookings, Monthly passes, Profile |
| `partner/` | Partner console (web) | Dashboard, Bookings, Pricing, Passes, Gates & staff, Payouts, Reports, plus `host.html` (phone app for private owners) |
| `attendant/` | Gate attendant app (Android) | Today, Scan, Walk-in, Exit & collect, Shift close, all in `index.html` |
| `admin/` | Nillu admin console (web) | City overview, Partner approvals, Lots, Refunds & disputes, Finance |

## Things to try in the demo

- **Landing page:** scroll slowly through the first section. The yellow car circles the block, finds the free bay, the gate lifts, and it parks.
- **Driver app:** go from Home to Map to Lot to Checkout and pay. Then, on the live pass, press **Simulate arrival at the gate**.
- **Partner console:** switch the **Mode** menu (Mall, Office, Apartment, City lot). The venue, passes and modules change with it.
- **Attendant app:** press **Scan**, then **Read now** several times. You'll see a booking, a monthly pass, a walk-in and an expired pass.
- **Admin console:** watch the live map and the bookings stream. Press **⌘K** to search, and approve a partner on the approvals page.

## Notes

- All lots, prices, people, plates and figures inside the apps are **sample data** for the demo. The city statistics on the landing page (1.28 crore vehicles, about 2,100 new vehicles a day, the Freedom Park MLCP) come from the research report.
- "Nillu" is a working name. Check the trademark before using it publicly.
- Built with plain HTML, CSS and JavaScript. The 3D scene uses Three.js (r149, MIT licence, included in `assets/vendor`). Fonts are Inter Tight and JetBrains Mono (OFL), included in `assets/fonts`.
- Animations respect the "reduce motion" accessibility setting.
- There is no back end. Bookings you make are saved only in this browser.

## Web now, phone apps later

All five products run as websites today:

| Product | Laptop | Phone browser | Install to the phone's home screen |
|---|---|---|---|
| Website | Full site | Responsive | — |
| Driver app (`driver/`) | Web app with a sidebar | Full screen with a bottom tab bar | Yes ("Add to Home Screen") |
| Attendant app (`attendant/`) | Gate-booth layout with a sidebar | Full screen, large buttons | Yes |
| Host app (`partner/host.html`) | Centred column | Full screen | Yes |
| Partner and admin consoles | Full web consoles | Usable, best on a laptop | — |

The driver, attendant and host apps are **installable web apps**. Each has a manifest, icons and an offline service worker (`sw.js`), so they open full-screen like a native app when added to the home screen. The service worker only works when the site is served over http, for example with `start.command`, not opened as a file.

**Moving to the App Store and Play Store (about 2 to 4 weeks after launch):** wrap the same `driver/` and `attendant/` folders with **Capacitor** (by Ionic). Capacitor packages web code as native iOS and Android apps with no rewrite. The screens, CSS and JavaScript stay exactly as they are. The native-only work is:

1. `npm i @capacitor/core @capacitor/cli` and `npx cap init`, pointing `webDir` at the app folder.
2. `npx cap add ios` and `npx cap add android`, then build in Xcode and Android Studio.
3. Add native plugins where they matter: Camera (plate and QR scanning at the gate), Push Notifications (booking reminders), Geolocation (lots near me), and UPI intents (payments).

When the back end is built, the apps keep calling the same API whether they run in a browser or as native apps.
# parking
