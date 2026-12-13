# domain

Pure business rules. No Firebase imports, fully unit-tested.

## Folders

- `booking/` — Booking state machine, holds, extensions, cancellations, no-shows.
- `pricing/` — Rate cards, time slabs, surge caps, promo codes, GST split.
- `inventory/` — Slot counting per lot, vehicle type and hour; overbooking protection.
- `passes/` — Monthly and event passes, QR token signing and rotation.
- `gate/` — Entry and exit matching: QR scan, ANPR plate match, manual override.
- `payments/` — Payment states, refunds rules, ledger entries (double entry).
- `payouts/` — Partner earnings, commission, settlement batches.
- `partners/` — Partner onboarding, KYC states, sector rules (mall, MLCP, metro, office, apartment, plot).
- `lots/` — Lot listing rules, opening hours, capacity, approval checks.
