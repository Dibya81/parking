# services

Wrappers around outside services.

## Folders

- `razorpay/` — Orders, payment verification, refunds, Route transfers to partner accounts.
- `maps/` — Geocoding and distance (Google Maps Platform or MapTiler).
- `messaging/` — SMS and WhatsApp (MSG91 or Gupshup) for OTP fallback, receipts and reminders.
- `email/` — Transactional email: invoices, partner statements.
- `push/` — Firebase Cloud Messaging: booking reminders, gate alerts.
- `anpr/` — Number-plate camera vendor adapters and plate normalisation.
- `storage/` — Signed upload and download URLs for files.
- `invoices/` — GST invoice numbering and PDF generation.
