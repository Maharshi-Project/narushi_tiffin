# Product Requirements — Narushi Tiffin Service

Detailed behaviour lives in [`BUSINESS_RULES.md`](BUSINESS_RULES.md); vocabulary in [`GLOSSARY.md`](../GLOSSARY.md).

## 1. Problem and goal

The business shares a daily lunch menu on WhatsApp and takes orders individually by WhatsApp. The operator consolidates orders by hand, sends weekly bills, and verifies UPI payments from screenshots. The PWA centralises menu publishing, ordering, order confirmation, kitchen counts, delivery tracking, weekly billing and payment records, while WhatsApp stays the channel for conversation and payment proof.

## 2. Users and roles

### Guest
- Opens a shared published menu link without login.
- Sees the day's dishes, bases, extras, standard prices ("From ₹60 / ₹80"), deadline and sold-out state.
- Can build a browser-local cart; cannot submit an order or see any account pages.

### Customer
- Signs up with name, mobile number, password and first address; must be admin-approved to order.
- Keeps cart and menu context through login.
- Manages own addresses.
- Builds tiffins pair by pair (Half = sabji or dal + bread; Full = that Half + dal + rice) and adds extras.
- Places orders for any published menu before its closing time; cancels unconfirmed orders; sends change requests for confirmed orders before the deadline.
- Sees own order history and status, in-app notifications, weekly bills, balances and payments.
- Views/downloads the business UPI QR and contacts the business on WhatsApp.

### Admin
- One `ADMIN` role; several admin accounts allowed, all with full access. The first admin is created during setup.
- Approves, rejects and blocks customers; resets passwords with a temporary password.
- Manages delivery areas (pincodes) and location charges, standard prices and default times.
- Maintains the catalogue (dishes, bases with set size, extras with price).
- Builds, publishes and closes daily menus from the catalogue; sets tiffin, dish and extra limits.
- Confirms or rejects every order (single or confirm-all), optionally changing tiffin prices on single confirmation; decides change requests; marks orders delivered; cancels orders.
- Views the kitchen summary.
- Finalises weekly bills, adds adjustments, records payments, tracks outstanding balances.
- Configures UPI ID/display name and uploads the QR image; shares menu and bill links via WhatsApp.

## 3. Functional requirements

### 3.1 Signup, login and approval
- Signup: full name, mobile, password, first address (house/building number, society/company name, locality, city area, pincode).
- Login: mobile + password (ADR 0006). No OTP or email in MVP. Admin-issued temporary password for resets; customer must change it at next login.
- New accounts are `PENDING`; only `APPROVED` customers can order. `REJECTED`/`BLOCKED` cannot.
- Approval card shows the customer's details and flags a pincode not yet served.
- Public menu browsing is never blocked by approval state.

### 3.2 Public menu and sharing
- Public route such as `/menu/:date`; anyone with the link sees a published menu.
- Public API returns published menu content, standard prices and sold-out state only.
- Guest cart is local; menu date and cart are preserved through signup/login back to checkout.

### 3.3 Catalogue and menu management
- Catalogue of dishes (sabji, dal), bases (with set size) and extras (with price); searchable; items switched off, never deleted; edited only in the Catalogue section.
- One lunch menu per date, built by selecting catalogue items; menus can be published days ahead.
- Per menu: tiffin limit, per-item limit and availability switch, deadline (default 10:30), closing time (default 12:00), late orders on/off.
- Menu states: `DRAFT`, `PUBLISHED`. "Close ordering" moves closing time to now.
- After orders exist, items can only be switched unavailable; the app lists affected customers.

### 3.4 Ordering
- Tiffin builder: each pair = one dish + one base; Half = 1 pair (sabji or dal + bread); Full = 2 pairs, the Half's pair then dal + rice. No other combinations; Full is offered only when the menu has an available dal and rice. A menu is publishable with at least one available sabji or dal and one bread.
- An order: one menu, one address, tiffin lines (grouped by identical contents) and extras. Several orders per customer per menu allowed.
- Checkout requires an approved customer and an address whose pincode is an active delivery area. No payment-method step (ADR 0005).
- Server calculates tiffin prices (standard + location charge), extras and totals.
- Before deadline → `PLACED`; deadline to closing time → `LATE_PLACED` (if late orders enabled); after closing time → refused.
- Order number is human-readable (`091224-017`).

### 3.5 Confirmation, changes and delivery (ADR 0007)
- Every order needs admin confirmation. Single confirm allows changing each tiffin line's price (optional reason). Confirm-all for `PLACED` orders shows total tiffins and per-dish/base counts first.
- Customers cancel unconfirmed orders freely and may edit `PLACED` orders before the deadline.
- Edits/cancellations of confirmed orders are change requests, allowed before the deadline, decided by admin, lapsing at closing time.
- Admin marks delivered: single order, per pincode, or all. Only delivered orders are billed.
- Unconfirmed orders expire at the end of the menu date.
- Dashboard warnings: unconfirmed orders (from the deadline); confirmed orders not marked delivered (from the next day).

### 3.6 Capacity and sold-out
- Optional tiffin limit per menu (Half and Full count one each), optional per-dish limit in pairs, optional per-extra quantity limit.
- `PLACED`, `CONFIRMED` and `DELIVERED` orders hold their share; `LATE_PLACED` orders are checked at confirmation.
- Backend prevents concurrent overselling. Sold-out messages shown to customers and guests.

### 3.7 Delivery areas and pricing
- A delivery area is one pincode with a name and optional location charge (per tiffin, same for Half and Full, not on extras).
- Standard prices (Half ₹60, Full ₹80) are editable in settings. No delivery fee.
- Orders snapshot address, pincode, location charge and prices.
- Admin filters orders and marks delivery by pincode.

### 3.8 Kitchen summary
- For a menu: tiffin totals (Half/Full), pairs per dish, pairs per base, pieces per countable base (pairs × set size), extras.
- Counts `CONFIRMED` and `DELIVERED` orders.

### 3.9 Weekly billing and UPI QR payment workflow
- Billing week Monday–Saturday; bill exists once a delivered order exists in that week and runs live during the week.
- Admin finalises the bill (typically Sunday) and shares it on WhatsApp. After finalising only adjustments change it; cancelling a billed order adds a credit automatically; a negative balance is shown and carried into the next bill.
- Admin records payments against the customer (cash or UPI, date, optional reference); applied to oldest bills first; never more than owed.
- Customer sees bills, balance (including negative), payments and an "Outstanding from last week" banner.
- Admin uploads the original UPI QR image; customers view/download it. Payment proof goes through WhatsApp; no in-app upload, gateway or automated verification.

### 3.10 Notifications and WhatsApp
- In-app notifications: order confirmed (with price), rejected, cancelled by admin, change request approved/rejected, bill finalised.
- WhatsApp click-to-chat/share for menu links, bill links, and admin messages to customers (name/phone visible on admin order list).
- Push notifications and automated WhatsApp Business API are post-MVP. Notification delivery is never part of a transaction's success.

### 3.11 Language and PWA
- **English only in MVP.** All UI text goes through i18n keys so Gujarati can be added later.
- Mobile-first, installable PWA; installation never required.
- Cache app shell/static assets only; never cache private data unsafely. No offline order submission.

## 4. Non-functional requirements

- Customer base: approximately 100–300.
- Secure authenticated API and role-based authorisation.
- Public endpoints expose published menu data only.
- Atomic, idempotent order submission; concurrency-safe capacity.
- Audit trail for order status, price changes at confirmation, change requests, adjustments and payments.
- Free-tier hosting for MVP (provider chosen later); time-based transitions must tolerate a sleeping backend.
- Usable on low-cost Android devices and modest connections.
