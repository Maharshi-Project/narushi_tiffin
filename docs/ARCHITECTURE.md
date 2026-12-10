# Technical Architecture

## 1. Architecture choice

Use a **separate React PWA frontend and Spring Boot backend**, with PostgreSQL as the database. Start with a modular monolith, not microservices. Customer and admin experiences share one frontend codebase but use separate route groups and role-aware navigation.

## 2. Technology stack

| Layer | Choice | Purpose |
|---|---|---|
| Frontend | React + TypeScript + Vite | Customer/admin PWA |
| UI | Tailwind CSS + shadcn/ui + Lucide | Mobile-first UI |
| Routing | React Router | Routes |
| Server state | TanStack Query | API cache and invalidation |
| Forms | React Hook Form + Zod | Client-side forms |
| Localization | i18next + react-i18next | English only in MVP; keys ready for Gujarati later |
| PWA | vite-plugin-pwa | Manifest/service worker |
| Backend | Java 21 + Spring Boot | Separate REST API |
| Security | Spring Security + JWT | Authentication and authorization |
| Persistence | Spring Data JPA + Hibernate | PostgreSQL access |
| Database | PostgreSQL | Relational source of truth |
| Migrations | Flyway | Versioned schema changes |
| Validation | Jakarta Bean Validation | API validation |
| API docs | SpringDoc OpenAPI | Swagger/OpenAPI |
| Backend tests | JUnit 5, Mockito, Testcontainers | Unit/integration tests |
| Frontend tests | Vitest, Playwright | UI and E2E tests |
| Frontend hosting | Cloudflare Pages | Static PWA hosting |
| Backend hosting | Java/container-capable host (free tier for MVP, chosen later) | Spring Boot deployment |
| File storage | S3-compatible object storage or Supabase Storage | UPI QR image |

Select hosting providers only after checking current free-tier quotas, cold starts, sleep/inactivity rules, bandwidth, database limits and backup options. The MVP targets free tiers; record the choice in an ADR before deploying. See ADR 0009 (proposed) for the researched options and recommendation.

## 3. High-level request flow

1. Browser loads static PWA from Cloudflare Pages.
2. Frontend calls Spring Boot REST endpoints on its own origin under `/api` (ADR 0008); a dev-server or production reverse proxy forwards them.
3. Spring Security authenticates requests and enforces roles/account state.
4. Application services apply business rules.
5. Spring Data JPA accesses PostgreSQL.
6. Flyway applies schema migrations during controlled deployment/startup.
7. Backend returns DTOs; never expose JPA entities directly.
8. Notifications/WhatsApp links are side effects or client handoffs, not transactional dependencies.

The frontend must not connect directly to PostgreSQL or use Supabase client APIs for business-table reads/writes.

## 4. Suggested frontend routes

```text
/                               # customer dashboard; admins → /admin; guests → /login
├── /menu                       # Public: next open menu (guests: top bar only, no side panel)
├── /menu/:date                 # Public published menu + tiffin builder
├── /login                      # centred, no side panel
├── /signup                     # centred, no side panel
├── /pending-approval
├── /change-password
├── /cart
├── /checkout/:date             # one day's cart → one order
├── /orders
├── /orders/:orderId            # status, cancel, change request
├── /orders/:orderId/edit       # PLACED, before the deadline
├── /orders/:orderId/change     # change request for a CONFIRMED order
├── /my-bills
├── /my-bills/:billId           # balance, payments, UPI QR download
├── /notifications              # bell in the top bar; unread highlighted, tap opens the page it is about
├── /account                    # addresses (with labels), password
└── /admin                      # dashboard: today's menu, approvals, menus this week, counts
    ├── /account                # the admin's own account (bottom of the side panel)
    ├── /notifications          # admin bell: new signups, orders, late orders, cancellations, change requests
    ├── /catalogue
    ├── /menus
    ├── /menus/:date            # select catalogue items, limits, times
    ├── /orders                 # by date/status/pincode/item; confirm (with price change), reject; confirm all (Waiting), deliver/cancel all (Confirmed)
    ├── /change-requests
    ├── /kitchen                # tiffin tiles + one item/count table
    ├── /customers              # search; approve/block one or many; password reset
    ├── /delivery-areas         # pincodes and location charges
    ├── /billing                # one week's bills; finalise ready bills
    ├── /billing/:billId        # one bill: finalise, adjustments, WhatsApp share
    ├── /payments               # customers who owe; record payment against customer
    └── /settings               # one form, one Save: prices, times, WhatsApp, UPI; asks before leaving unsaved
```

There is no Admins page in the MVP. The backend keeps `POST /api/admin/admins` (an admin can add another admin), but the UI does not link to it; the first admin comes from the bootstrap procedure.

Both the customer and admin areas use a side panel: section links at the top, the account at the bottom; on phones it opens as a drawer from the top bar. Admin screens load as a separate code chunk.

Frontend route guards improve UX only; backend authorization is mandatory.

## 5. Suggested repository layout

```text
narushi-tiffin/
├── frontend/
│   ├── src/app/
│   ├── src/components/
│   ├── src/features/{auth,menu,tiffin-builder,cart,checkout,orders,billing,notifications,customers,catalogue,delivery,admin}/
│   ├── src/lib/{api-client,query-client,i18n}/
│   ├── src/locales/en/
│   └── public/
├── backend/
│   ├── src/main/java/com/narushi/
│   │   ├── common/
│   │   ├── auth/
│   │   ├── customer/
│   │   ├── catalogue/
│   │   ├── menu/
│   │   ├── order/
│   │   ├── delivery/
│   │   ├── billing/
│   │   ├── payment/
│   │   ├── notification/
│   │   ├── report/
│   │   └── settings/
│   ├── src/main/resources/db/migration/
│   ├── pom.xml
│   └── Dockerfile
├── docs/
├── GLOSSARY.md
├── AGENTS.md
└── README.md
```

Each backend module should own its controller, DTO, service, repository and entity where appropriate. Modules communicate through application services/interfaces, not direct cross-module table manipulation scattered throughout the codebase.

## 6. Backend module responsibilities

- `auth`: signup/login, token lifecycle, current principal, admin-issued temporary passwords.
- `customer`: profile, approval/rejection/blocking, addresses.
- `catalogue`: dishes, bases (set size), extras (price); switch off, never delete.
- `menu`: daily menus built from catalogue items, per-menu limits/availability, deadline, closing time, late-order switch, publishing.
- `order`: tiffin/pair validation, placing, customer edit/cancel, change requests, confirmation (single with price change, confirm all), rejection, delivery marking, admin cancellation, expiry, snapshots, capacity.
- `delivery`: delivery areas (pincodes), location charges, serviceability lookup.
- `billing`: weekly bills, attaching delivered orders, finalising, adjustments, carry-forward, balances, and admin-recorded payments with oldest-first allocation (payments and bills share one per-customer lock, so they live together). Reads order totals through the `BilledOrders` port that the order module implements.
- `payment`: business UPI settings and the QR image (upload, validation, serving). No gateway or proof upload in MVP.
- `notification`: in-app notification records; failures must not undo business operations.
- `report`: kitchen summary and basic billing reports.
- `settings`: standard prices, default deadline/closing time, "confirmed by" text, WhatsApp contact.

## 7. Authentication and authorization

Decided in ADR 0006: mobile number + password login, with admin-issued temporary passwords for resets; no OTP or email in MVP. Implementation: Spring Security with JWT access tokens, securely hashed passwords (Argon2 or BCrypt), and a refresh-token strategy appropriate to the client. Do not combine two auth authorities casually.

Roles: `CUSTOMER`, `ADMIN`. Customer approval state: `PENDING`, `APPROVED`, `REJECTED`, `BLOCKED`. A valid token alone does not grant ordering permission: the backend checks approval state on every order operation. Admin role assignment and approval changes are protected server-side. Admin accounts are created by a setup procedure, never through public signup.

Tokens live in HttpOnly, SameSite=Lax cookies on a same-origin `/api` (ADR 0008): a 15-minute access JWT (`nt_access`) and a rotating 30-day refresh token (`nt_refresh`, stored hashed). State-changing requests carry Spring Security's SPA CSRF token. Never store signing secrets in frontend environment variables.

## 8. Order transactions

Placing an order executes in one transaction:
1. Identify the caller from the Spring Security principal; verify the customer is approved.
2. Lock the menu row (`SELECT … FOR UPDATE`).
3. Validate the menu is published and now (server clock, `Asia/Kolkata`) is before closing time.
4. Decide `PLACED` (before deadline) or `LATE_PLACED` (deadline to closing time, only if late orders are enabled).
5. Validate every tiffin: Half = 1 pair, Full = 2 pairs; each pair = one available dish + one available base on this menu. Validate extras.
6. Resolve the address and check its pincode is an active delivery area.
7. Calculate tiffin prices (standard price + location charge), extras and total with `BigDecimal`.
8. For `PLACED`: check tiffin, dish and extra limits against what `PLACED`/`CONFIRMED`/`DELIVERED` orders already hold.
9. Allocate the order number from the menu's sequence.
10. Persist order, tiffins, pairs, extras, snapshots and status history; enforce idempotency.

Confirming a `LATE_PLACED` order, approving an edit change request, and customer edits of `PLACED` orders re-run the limit checks under the same menu lock. Confirm-all confirms `PLACED` orders only (they already hold their share). Marking delivered attaches the order to the customer's open weekly bill. See [`DATABASE_DESIGN.md`](DATABASE_DESIGN.md) §7 for the full operation list.

Time-based transitions (unconfirmed orders expiring at end of menu date, change requests lapsing at closing time) run as an idempotent sweep on a schedule and at startup, and reads treat overdue rows as expired/lapsed, because a free-tier backend may be asleep when a scheduled job should fire.

## 9. Public menu API

Public unauthenticated endpoints may return only published menu data for a requested date: menu date, deadline/closing time, dishes, bases and extras with names/descriptions, standard prices, extra prices, and sold-out state. Do not return customer data, order counts, exact remaining capacity, unpublished menus, location charges or admin settings.

## 10. UPI QR image storage

Admin uploads the original QR image to private or controlled object storage. Store the object key/path and safe metadata in `business_payment_settings`. Backend provides an authorized admin upload/update flow and a customer-readable QR image URL or streaming endpoint. Customers can view and download the original image. Validate file type/size, use generated object names, and do not accept arbitrary remote URLs. Keep the QR image accessible to customers only when payment instructions are shown; never expose storage credentials.

Until the hosting ADR picks object storage, the original bytes are kept in the `stored_files` table and streamed by `GET /api/payment-info/qr` (authenticated, `?download=true` for an attachment) and `GET /api/admin/payment-settings/qr`. Only PNG, JPEG and WebP up to 2 MB are accepted, detected from the file's bytes.

## 11. Weekly billing and payments

A customer's weekly bill (Monday–Saturday) is created when their first order of that week is marked delivered; delivered orders attach to it and its totals are derived live. Finalising freezes it; afterwards only adjustments change it (automatic credit when a billed order is cancelled, manual credit/charge, carry-forward of negative balances into the next finalised bill). Payments are recorded against the customer, refused if above the total outstanding, and allocated to the oldest bills first. Payment proof stays in WhatsApp (ADR 0004, ADR 0005).

## 12. PWA, WhatsApp and notifications

- Cache app shell/static assets only; do not cache private order/bill data unsafely. The Workbox service worker (`vite-plugin-pwa`, `generateSW`) precaches the built files, answers page loads offline with `index.html`, and never touches `/api/*`. Icons and the manifest come from `public/logo.svg` (temporary until the final logo).
- No offline order submission or background replay in MVP. Offline, `apiFetch` refuses state-changing requests before sending (`ApiError` code `OFFLINE`, "Nothing was sent"), a failed connection becomes the same clear error, and TanStack Query mutations use `networkMode: 'always'` with no retry so nothing is paused and sent later. An `OfflineBanner` shows on every screen while `navigator.onLine` is false, and checkout disables **Place order**.
- Tests: `e2e/pwa.spec.ts` (manifest, service worker, offline reload; Chromium) and the offline checks in `e2e/mobile.spec.ts`. `npm run test:journey` (`playwright.journey.config.ts`, `journey/`) runs the whole week against the real backend with a throwaway Testcontainers PostgreSQL; it needs Docker and Java 21 and also runs in CI.
- In-app notifications are rows written right after the transaction of the event they describe commits (confirmation, rejection, cancellation, change decision, bill finalised), in their own transaction so a failure cannot undo the event; the customer's bell polls them. Push notifications are post-MVP.
- Use WhatsApp click-to-chat/share links for menu and bill handoff and admin messages. Automated WhatsApp Business API is post-MVP.

## 13. Environments and deployment

Maintain separate development and production environments. Frontend environment variables contain only public API base URL and public configuration. Backend secrets include database URL/credentials, JWT signing secret, object-storage credentials, and any notification credentials. Store secrets in host secret management. Serve the API same-origin under `/api` via a reverse proxy (ADR 0008; no CORS needed), HTTPS, health checks, logs, database backups/exports, and migration strategy. Production setup and the owner's steps: ADR 0009 and `docs/DEPLOYMENT.md` (`SPRING_PROFILES_ACTIVE=prod`, `deploy/`, the Pages Function in `frontend/functions/`, nightly encrypted backups in `.github/workflows/backup.yml`).
