# src

Function source code.

## Folders

- `config/` — Typed environment config, secret names, region, constants per environment.
- `core/` — Shared plumbing used by every module.
- `domain/` — Pure business rules. No Firebase imports, fully unit-tested.
- `repositories/` — All Firestore reads and writes, one file per collection. Domain code never touches Firestore directly.
- `services/` — Wrappers around outside services.
- `api/` — Callable functions, grouped by the app that calls them.
- `webhooks/` — HTTP endpoints called by outside systems (signature checked).
- `triggers/` — Background functions that react to changes.
- `scheduled/` — Timed jobs: no-shows, daily payouts, daily stats, reminders, cleanup.
- `tasks/` — Cloud Tasks handlers: release an unpaid hold exactly at its expiry time.
- `types/` — Backend-only TypeScript types.
