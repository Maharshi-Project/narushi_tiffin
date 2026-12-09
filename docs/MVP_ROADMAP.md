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
- [ ] Research free-tier hosting for backend and PostgreSQL (sleep policy, cold start, quotas, backups); record the choice as an ADR.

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
- [ ] Checkout: approved customer, served pincode, server-side pricing, snapshots, idempotency, order numbers.
- [ ] `PLACED` / `LATE_PLACED` / refused by deadline and closing time.
- [ ] Tiffin, dish and extra limits enforced transactionally; sold-out states from held quantities (Milestone 2 shows sold out only for unavailable items and zero limits).
- [ ] Menu builder: items used by orders can only be switched unavailable, not removed; list affected customers.
- [ ] Admin confirm single (with tiffin price change) / confirm all (with counts popup) / reject.
- [ ] Customer cancel/edit of unconfirmed orders; change requests for confirmed orders; admin decisions; lapse at closing time.
- [ ] Expiry of unconfirmed orders at end of menu date (sweep + startup + read-time).
- [ ] Kitchen summary (tiffins, pairs per dish/base, pieces).
- [ ] In-app notifications for order events.
- [ ] Dashboard: order counts and value, warnings for unconfirmed orders.

**Exit:** Orders flow from placement to confirmation; concurrent orders cannot oversell; kitchen totals are accurate.

## Milestone 4 — Delivery, weekly billing and payments

- [ ] Mark delivered: single, per pincode, all; dashboard warning for confirmed-not-delivered.
- [ ] Admin cancellation with reasons.
- [ ] Weekly bills (Monday–Saturday) created and updated as orders are delivered; customer views running bill.
- [ ] Finalise bill; automatic credit for cancelled billed orders; manual adjustments; negative-balance carry-forward.
- [ ] Record payments against customer; refuse overpayment; oldest-first allocation; settlement status.
- [ ] Admin UPI QR upload, UPI ID/display name, enable/disable; customer view/download.
- [ ] WhatsApp share for bills; outstanding banner for customers; unpaid list for admin.
- [ ] In-app notification for finalised bills.

**Exit:** Delivered orders are billed correctly; customer downloads QR and pays outside the app; admin records verified payments.

## Milestone 5 — PWA and launch QA

- [ ] PWA manifest, icons (temporary until final logo), service worker, offline fallback.
- [ ] No offline order submission; safe error state while offline.
- [ ] Playwright critical journeys.
- [ ] Test public menu data exposure, customer isolation, admin authorization.
- [ ] Test deadline and closing-time boundaries in `Asia/Kolkata`.
- [ ] Test concurrent limits (tiffin, dish, extra) and late-order confirmation.
- [ ] Test change requests, expiry, lapse.
- [ ] Test billing: duplicate prevention, adjustments, carry-forward, overpayment refusal, allocation.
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

- [ ] Backend authorization tested for every protected endpoint.
- [ ] Public menu endpoints expose only published safe data.
- [ ] No secrets in frontend bundle or repository.
- [ ] Server calculates prices, deadlines, closing time and capacity.
- [ ] Atomic/idempotent order creation and concurrency tests pass.
- [ ] Late-order confirmation and edit approvals re-check limits.
- [ ] Only delivered orders are billed; no order on two bills.
- [ ] Payments never exceed outstanding; balances reconcile.
- [ ] QR image download tested on Android and iOS browsers.
- [ ] WhatsApp payment-proof flow documented for customers/admin.
- [ ] Backups, logs, provider quotas and free-tier sleep policies reviewed.
