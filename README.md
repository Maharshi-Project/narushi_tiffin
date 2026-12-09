# Narushi Tiffin Service — Project Documentation

This repository contains the product requirements, architecture, database design, business rules, UI/branding direction, development roadmap, and architecture decisions for the Narushi Tiffin Service PWA.

> **Brand note:** The attached current logo is only a visual reference for a provisional warm cream, deep red, turmeric yellow, orange, and brown palette. The final logo and brand identity will be decided later.

## Product summary

A mobile-first PWA for a lunch tiffin service currently managed through WhatsApp. Customers browse a public daily menu, build Half or Full tiffins from the day's dishes, and order once an admin has approved their account. The admin confirms every order, tracks delivery, sees kitchen counts, finalises weekly bills and records payments. Vocabulary is defined in [`GLOSSARY.md`](GLOSSARY.md).

## Confirmed requirements and decisions

| Topic | Decision |
|---|---|
| Customer base | Approximately 100–300 |
| Accounts | Mobile number + password; admin approval required before ordering; admin-issued password resets (ADR 0006) |
| Public menu | Anyone with a menu link can view a published menu, standard prices and sold-out state without login |
| Cart | Guests may build a local cart; login and approval required at checkout |
| Menu | One lunch menu per date, built from a catalogue of dishes, bases and extras; menus can be published days ahead |
| Tiffins | A pair is one dish + one base; Half = 1 pair (₹60), Full = 2 pairs (₹80); extras priced separately |
| Delivery and pricing | Delivery areas are pincodes with an optional per-tiffin location charge; no delivery fee |
| Times | Deadline 10:30 AM (later orders are late placed), closing time 12:00 PM (no orders after); both adjustable, `Asia/Kolkata` |
| Order confirmation | Admin confirms every order (single or confirm-all) and may change tiffin prices when confirming (ADR 0007) |
| Changes | Customers cancel unconfirmed orders freely; changes to confirmed orders are requests the admin decides |
| Capacity | Optional tiffin limit per menu, per-dish limit in pairs, per-extra limit |
| Weekly billing | Monday–Saturday; only delivered orders are billed; admin finalises on Sunday (ADR 0004, ADR 0005) |
| Payments | Cash or UPI outside the app; admin records payments against the customer, never above what is owed |
| UPI QR | Admin uploads the original UPI QR image; customer can view and download it |
| Payment proof | Screenshot sent through WhatsApp; no in-app upload |
| Notifications | In-app notifications; push and automated WhatsApp are post-MVP |
| Language | English only in MVP; i18n-ready for Gujarati later |
| Hosting | Cloudflare Pages for frontend; free-tier backend and PostgreSQL, provider chosen later |
| Logo | Decide later; current logo is not final |

## Documentation map

- [Product requirements](docs/PRODUCT_REQUIREMENTS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database design](docs/DATABASE_DESIGN.md)
- [Business rules](docs/BUSINESS_RULES.md)
- [UI, UX and brand direction](docs/UI_UX_AND_BRANDING.md)
- [MVP roadmap](docs/MVP_ROADMAP.md)
- [AI coding agent instructions](AGENTS.md)
- [Architecture decisions](docs/adr/)
- [Glossary](GLOSSARY.md)

## Engineering principles

1. Spring Boot is the sole application API and business-logic boundary; the browser must not access business tables directly.
2. PostgreSQL is the source of truth. Never trust browser-supplied prices, totals, permissions, approval status, deadlines, or available quantities.
3. Order placement, confirmation and change approval must be transactional, concurrency-safe, and idempotent where applicable.
4. Customers can access only their own private account, addresses, orders, and bills.
5. Store timestamps as `TIMESTAMPTZ`; interpret business deadlines in `Asia/Kolkata`.
6. A notification or WhatsApp handoff failure must not undo a committed order, confirmation, bill or payment.
7. Keep the first release small; no payment gateway, automated WhatsApp API, microservices, or route optimization in MVP.
8. Keep the app usable on low-cost Android devices and modest mobile connections.

## Local development

Prerequisites: Java 21, Node (version in `frontend/.nvmrc`), Docker.

```sh
# 1. Database (PostgreSQL 17 on localhost:5432)
docker compose up -d

# 2. Backend API on http://localhost:8080 (local profile: Flyway migrates, a local admin is created)
cd backend && ./mvnw spring-boot:run

# 3. Frontend on http://localhost:5173 (forwards /api to the backend, ADR 0008)
cd frontend && npm install && npm run dev
```

Local admin login: mobile `99999 99999`, password `admin-local-only` (you will be asked to set a new password). These come from `backend/src/main/resources/application-local.yml` and exist only locally.

To see a menu end to end: as the admin, add your pincodes under **Delivery areas**, add dishes, bases and extras under **Catalogue**, then open a day under **Menus**, pick items and **Publish**. The home page (logged out) then shows that menu with the tiffin builder and cart. To order, sign up as a customer, approve them in **Customers** (their pincode must be a delivery area), check out from the cart, then confirm the order under **Orders**; **Kitchen** shows what to cook.

To bill a week: on or after the menu day, mark confirmed orders delivered under **Orders** (one at a time, or **Mark N delivered** with the Confirmed filter, optionally for one pincode). Each customer's bill for the week appears under **Bills** and under **My bills** for the customer. After Saturday, **Finalise ready bills**, open a bill to add a credit or charge or **Share on WhatsApp**, and record money received under **Payments**. Upload the business UPI QR under **Settings** and turn on **Show to customers** so it appears on customers' bills.

**On your phone:** run the frontend with `npm run dev -- --host` and open `http://<your-mac-ip>:5173` on the same Wi-Fi (`ipconfig getifaddr en0` shows the IP). API calls go through the dev server, so nothing else needs configuring. Installing to the home screen needs HTTPS, so test that after deployment.

API docs: http://localhost:8080/swagger-ui.html.

Checks (also run in CI):

```sh
cd backend && ./mvnw verify          # tests (Testcontainers needs Docker) + format check; ./mvnw spotless:apply to format
cd frontend && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build
cd frontend && npm run test:e2e      # iPhone/Android checks in WebKit and Chromium
```

Configuration is via environment variables listed in `.env.example`.
