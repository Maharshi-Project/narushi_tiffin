# MVP Development Roadmap

Build incrementally. Prioritize a reliable end-to-end order → confirm → deliver → bill workflow before polish. The timeline depends on provider setup and testing; do not treat estimates as guarantees.

## Milestone 0 — Repository and project foundation

- [x] Create monorepo with `frontend/`, `backend/`, and `docs/`.
- [x] Set up React + TypeScript + Vite frontend.
- [x] Set up Java 21 + Spring Boot backend.
- [x] Configure Tailwind/shadcn, routing, TanStack Query, forms, i18next (English locale only).
- [x] Configure Spring Security, JPA, PostgreSQL, Flyway, validation, OpenAPI.
- [x] Add `.env.example` files with placeholders only.
- [x] Configure lint/format and CI build checks.
- [x] Research free-tier hosting for backend and PostgreSQL (sleep policy, cold start, quotas, backups); record the choice as an ADR (ADR 0009, proposed).

**Exit:** Both apps run locally; frontend can call backend health endpoint; Flyway connects to local PostgreSQL.

## Milestone 1 — Authentication and customer approval

- [x] Mobile + password signup/login and token lifecycle (ADR 0006).
- [x] Signup with first address (pincode); customer created `PENDING`.
- [x] Admin bootstrap procedure (setup only; multiple admins allowed).
- [x] Admin approve/reject/block; approval card flags unserved pincode.
- [x] Admin-issued temporary password and forced change at next login.
- [x] Customer address management.
- [x] Test unauthorized, pending, blocked, customer and admin access.

**Exit:** Only an approved customer can access protected ordering actions; guests can still access public menu routes.

## Milestone 2 — Catalogue, delivery areas and menus

- [x] Catalogue: dishes (sabji/dal), bases with set size, extras with price; search; switch off.
- [x] Delivery areas by pincode with location charge; standard prices and default times in settings.
- [x] Admin menu builder: pick date, select catalogue items, per-item limit/availability, tiffin limit, deadline, closing time, late-order switch; draft/publish; close ordering.
- [x] Public published-menu endpoint and page (standard "From" prices, sold-out state).
- [x] Guest cart and menu context persistence through login.

- [x] Admin dashboard (today's menu, approvals waiting, menus this week, catalogue and area counts); side-panel navigation for admin and customers; address labels (Home/Office/Work).

**Exit:** Shared link opens a published menu for a guest; admin can publish menus for several days ahead.

## Milestone 3 — Ordering, confirmation and capacity

- [x] Tiffin builder: pair by pair, Half/Full, extras (built in Milestone 2 with the guest cart).
- [x] Checkout: approved customer, served pincode, server-side pricing, snapshots, idempotency, order numbers.
- [x] `PLACED` / `LATE_PLACED` / refused by deadline and closing time.
- [x] Tiffin, dish and extra limits enforced transactionally (menu row lock; concurrency test); sold-out states from held quantities.
- [x] Menu builder: items used by orders can only be switched unavailable, not removed; list affected customers.
- [x] Admin confirm single (with tiffin price change) / confirm all (with counts popup) / reject.
- [x] Customer cancel/edit of unconfirmed orders; change requests for confirmed orders; admin decisions; lapse at closing time.
- [x] Expiry of unconfirmed orders at end of menu date (sweep + startup + read-time).
- [x] Kitchen summary (tiffins, pairs per dish/base, pieces).
- [x] In-app notifications for order events.
- [x] Dashboard: order counts and value, warnings for unconfirmed orders.

**Exit:** Orders flow from placement to confirmation; concurrent orders cannot oversell; kitchen totals are accurate.

## Milestone 4 — Delivery, weekly billing and payments

- [x] Mark delivered: single, per pincode, all; dashboard warning for confirmed-not-delivered.
- [x] Admin cancellation with reasons.
- [x] Weekly bills (Monday–Saturday) created and updated as orders are delivered; customer views running bill.
- [x] Finalise bill; automatic credit for cancelled billed orders; manual adjustments; negative-balance carry-forward.
- [x] Record payments against customer; refuse overpayment; oldest-first allocation; settlement status.
- [x] Admin UPI QR upload, UPI ID/display name, enable/disable; customer view/download.
- [x] WhatsApp share for bills; outstanding banner for customers; unpaid list for admin.
- [x] In-app notification for finalised bills.

**Exit:** Delivered orders are billed correctly; customer downloads QR and pays outside the app; admin records verified payments.

## Milestone 5 — PWA and launch QA

- [x] PWA manifest, icons (temporary until final logo), service worker, offline fallback (`e2e/pwa.spec.ts`).
- [x] No offline order submission; safe error state while offline (offline banner, nothing queued).
- [x] Playwright critical journeys: the whole week on the real backend (`npm run test:journey`, also in CI).
- [x] Test public menu data exposure, customer isolation, admin authorization.
- [x] Test deadline and closing-time boundaries in `Asia/Kolkata`.
- [x] Test concurrent limits (tiffin, dish, extra) and late-order confirmation.
- [x] Test change requests, expiry, lapse.
- [x] Test billing: duplicate prevention, adjustments, carry-forward, overpayment refusal, allocation.
- [ ] Deploy frontend/backend/database; configure HTTPS, CORS, secrets, backups and monitoring.
- [ ] Pilot with a small group before full rollout.

**Exit:** Real customer can browse, register, get approved, order, get confirmed and see the bill; admin can run a full week end to end.

## Post-MVP

- [ ] Gujarati language (translation file + `_gu` columns).
- [ ] Browser push notifications.
- [ ] Automated WhatsApp Business Platform integration.
- [ ] Phone OTP login.
- [ ] Printable kitchen report and richer sales analytics.
- [ ] Customer reorder shortcut/subscriptions.
- [ ] Admin/staff roles with fewer permissions.
- [ ] Online payment gateway only if business requests it.
- [ ] Route optimization if delivery volume justifies it.

## Release checklist

- [x] Backend authorization tested for every protected endpoint.
- [x] Public menu endpoints expose only published safe data.
- [x] No secrets in frontend bundle or repository (checked 2026-12-10; `application-local.yml` holds local-only values).
- [x] Server calculates prices, deadlines, closing time and capacity.
- [x] Atomic/idempotent order creation and concurrency tests pass.
- [x] Late-order confirmation and edit approvals re-check limits.
- [x] Only delivered orders are billed; no order on two bills.
- [x] Payments never exceed outstanding; balances reconcile.
- [ ] QR image download tested on Android and iOS browsers.
- [ ] WhatsApp payment-proof flow documented for customers/admin.
- [ ] Backups, logs, provider quotas and free-tier sleep policies reviewed (researched in ADR 0009; set up at deploy).
