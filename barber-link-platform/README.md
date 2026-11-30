# BARBER LINK (working name) - Phase 1 platform

Lead intake, assignment and follow-up tracking for salons. Launch area: Madinaty, Egypt.
Built with Python 3 standard library and SQLite. No external packages.

## Run

    BL_DEMO_PASSWORD='CHANGE-ME-before-deploy' python3 server.py

Open http://127.0.0.1:8080

Env vars: BL_HOST, BL_PORT (8080), BL_DB (data/barberlink.db), BL_DEMO_PASSWORD.
Without BL_DEMO_PASSWORD a random demo password is printed once at first start.

## Demo accounts (sample data)

- admin@barberlink.test (admin)
- owner@noor.test (owner, Noor Barber Studio)
- staff@noor.test (staff, Noor Barber Studio)
- owner@sultan.test (owner, Sultan Grooming House)

Change or delete these before any real use.

## What works

- Customer: browse salons, pick service, date, slot, send request, track by code + phone. English and Arabic (RTL).
- Staff and owner: lead dashboard, assign barber, confirm, done, no-show, cancel, notes, follow-ups, team and services.
- Admin: areas on/off, salons, users, overview, audit log.
- Lead lifecycle: new, assigned, confirmed, done, cancelled, no_show.
- Follow-ups: reminder before visit (2 hours), follow-up after done (1 day), custom.
- Consent record stored with every lead (version 2026-11-v1).

## Architecture

- schema.sql: portable SQL. Future tables exist (providers, on_demand_requests, job_posts, professional_services) with no UI or API yet.
- core.py: business rules. server.py: routes, roles, rate limit, static files. web/: vanilla JS single page app.
- adapters/payments.py: record-only gateway. Paymob or Fawry plug in here.
- adapters/notify.py: outbox table. SMS and WhatsApp senders plug in here.
- Roles: customer (public), staff, owner, provider (reserved), admin.

## API (JSON, /api)

Public: GET areas, time, salons, salons/:id, slots. POST leads, leads/track, auth/login.
Signed in: POST auth/logout, GET me.
Managers: GET summary, leads, leads/:id, follow-ups, team. POST leads/:id/assign, status, notes, follow-ups, follow-ups/:id/done.
Owner and admin: POST team/barbers, team/services.
Admin: GET admin/overview, salons, users, audit. POST admin/salons, salons/:id/active, users, areas, areas/:id/active.

## Security

scrypt password hashes, hashed session tokens, rate limiting, CSP and security headers, no inline script, DOM built with textContent, 64 KB body limit, path traversal guard, salon-level data isolation, audit log.

## Egypt PDPL (Law 151/2020)

Consent captured per lead. Minimal data (name, phone). Audit log. Confirm hosting location and a data retention rule with a lawyer before launch.

## Move to PostgreSQL

Schema uses portable types. Replace sqlite3 calls in core.py with a PostgreSQL driver, switch AUTOINCREMENT to identity columns, and use a real migration tool.

## Tests

    python3 -m unittest discover -s tests

9 API tests. A browser click-through test was run in headless Chrome (booking, tracking, staff assign and confirm, follow-ups, Arabic, admin).

## Known limits

- Fixed 30 minute slots. Capacity equals active barbers. Service duration overlap is not modelled.
- No online payment. No real SMS or WhatsApp.
- Rating is seed data, not computed.
- Rate limiting is in memory. Run behind HTTPS and a reverse proxy.
- Egypt time is UTC+2 fallback if tz data is missing. Check daylight saving rules.

## Not built

Provider interface, on-demand home services, recruitment, professional marketplace, mobile app. Next.js and PostgreSQL were not used because package installs are off in this environment.
