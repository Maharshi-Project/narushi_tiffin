# Database Design — PostgreSQL

Use PostgreSQL with Flyway-managed migrations. Spring Boot is the only application interface to the database; do not expose application tables directly to the browser. Business behaviour is defined in [`BUSINESS_RULES.md`](BUSINESS_RULES.md); terms in [`GLOSSARY.md`](../GLOSSARY.md).

## 1. Conventions

- Primary keys: UUID.
- Timestamps: `TIMESTAMPTZ`; business timezone `Asia/Kolkata`. Calendar days (`menu_date`, `week_start`, `paid_on`) are `DATE`.
- Money: `NUMERIC(12,2)` and Java `BigDecimal`; non-negative unless stated.
- Use foreign keys, check constraints, unique constraints and indexes.
- Prefer state changes over deleting business records. Orders, bills, adjustments and payments are never deleted.
- English only in MVP: one `name`/`description` column per item. Adding Gujarati later is one migration adding `_gu` columns.

## 2. Tables

### Identity

**`users`**: `id`, `mobile` (unique, normalised `+91XXXXXXXXXX`), `full_name`, `password_hash`, `role` (`CUSTOMER`, `ADMIN`), `must_change_password`, `is_enabled`, timestamps. Admin accounts are created by a setup procedure or by another admin, never through signup (ADR 0006).

**`customers`**: `user_id` (PK, FK `users`), `customer_code` (unique, e.g. `C0142`, from a sequence; used in bill numbers), `approval_status` (`PENDING`, `APPROVED`, `REJECTED`, `BLOCKED`), `approval_note`, `decided_by`, `decided_at`, timestamps.

**`refresh_tokens`**: `id`, `user_id`, `token_hash` (SHA-256, unique), `expires_at`, `revoked_at`, `created_at`. Rotated on every use; reuse of a revoked token revokes all of the user's tokens (ADR 0008).

### Delivery and addresses

**`delivery_areas`**: `id`, `pincode CHAR(6) UNIQUE`, `name` (e.g. "Satellite"), `location_charge NUMERIC(12,2) DEFAULT 0`, `is_active`, timestamps.

**`customer_addresses`**: `id`, `customer_id`, `label NULL` (the customer's own name, e.g. Home, Office, Work), `house_number`, `building_or_society`, `locality`, `city_area`, `pincode CHAR(6)`, `is_default`, `archived_at`, timestamps. No FK to `delivery_areas`: an address may carry a pincode not yet served. Serviceability is a lookup of an active `delivery_areas` row by pincode. One default address per customer (partial unique index on `customer_id WHERE is_default AND archived_at IS NULL`); the default cannot be archived.

### Catalogue and menus

**`catalogue_items`**: `id`, `kind` (`SABJI`, `DAL`, `BREAD`, `RICE`, `EXTRA`; `BREAD` and `RICE` are the two kinds of base), `name`, `description`, `set_size INTEGER NULL` (breads with countable pieces, e.g. Roti 4; NULL otherwise), `price NUMERIC(12,2) NULL` (required for `EXTRA`, NULL otherwise), `is_active`, timestamps. Checks: `price IS NOT NULL` iff `kind = 'EXTRA'`; `set_size` only for `BREAD`. Unique `(kind, lower(name))`; `kind` cannot change after creation. Migration V7 split the former `BASE` kind: rows with a set size became `BREAD`, the rest `RICE`; orders are unaffected because they snapshot names and set sizes, not kinds.

**`menus`**: `id`, `menu_date DATE UNIQUE`, `status` (`DRAFT`, `PUBLISHED`), `deadline_at`, `closing_at` (check `deadline_at <= closing_at`), `late_orders_enabled`, `tiffin_limit INTEGER NULL` (NULL = no limit), `next_order_seq INTEGER DEFAULT 1` (for order numbers), `published_at` (set iff `PUBLISHED`), `created_by`, timestamps.

**`menu_items`**: `id`, `menu_id`, `catalogue_item_id`, `item_limit INTEGER NULL` (pairs for dishes, quantity for extras), `is_available`, `sort_order`. Unique `(menu_id, catalogue_item_id)`. Rows referenced by orders are never deleted.

### Orders

**`orders`**: `id`, `order_number UNIQUE` (e.g. `091224-017`), `customer_id`, `menu_id`, `status` (`PLACED`, `LATE_PLACED`, `CONFIRMED`, `DELIVERED`, `REJECTED`, `CANCELLED`, `EXPIRED`), `address_id`, `address_snapshot JSONB`, `delivery_pincode`, `delivery_area_name`, `location_charge` (snapshot), `total_amount`, `customer_note`, `idempotency_key`, `version` (optimistic locking), `bill_id NULL` (FK `weekly_bills`, set when delivered), `placed_at`, `confirmed_at`, `confirmed_by`, `delivered_at`, `delivered_by`, `cancelled_at`, `cancelled_by`, `cancel_reason`, `rejected_at`, `rejected_by`, `rejection_reason`, timestamps. Unique `(customer_id, idempotency_key)` where key is not null.

**`order_tiffins`**: `id`, `order_id`, `size` (`HALF`, `FULL`), `quantity CHECK (quantity > 0)`, `standard_price` (snapshot), `unit_price` (tiffin price charged: standard + location charge, or admin's price at confirmation), `price_note NULL` (admin's reason when changed), `line_total`, `sort_order`.

**`order_tiffin_pairs`**: `id`, `order_tiffin_id`, `position` (1 or 2), `dish_menu_item_id`, `base_menu_item_id`, `dish_name`, `base_name`, `base_set_size` (snapshots). A Half has exactly one row, a Full exactly two (enforced by the service; unique `(order_tiffin_id, position)`). Position 1 is always sabji or dal + bread; position 2 (Full only) is dal + rice (BUSINESS_RULES §4, enforced by the service, not the schema).

**`order_extras`**: `id`, `order_id`, `menu_item_id`, `name`, `unit_price`, `quantity CHECK (quantity > 0)`, `line_total`.

**`order_change_requests`**: `id`, `order_id`, `kind` (`EDIT`, `CANCEL`), `status` (`PENDING`, `APPROVED`, `REJECTED`, `LAPSED`), `proposed_order JSONB NULL` (the edited tiffins/extras/address for `EDIT`), `requested_at`, `decided_at`, `decided_by`, `note`. At most one pending request per order (partial unique index on `order_id WHERE status = 'PENDING'`).

**`order_status_history`**: `id`, `order_id`, `old_status`, `new_status`, `changed_by`, `note`, `created_at`. Also records price changes at confirmation and change-request decisions.

### Billing and payments

**`weekly_bills`**: `id`, `bill_number UNIQUE` (e.g. `W50-2026-C0142`), `customer_id`, `week_start DATE` (a Monday; check `EXTRACT(ISODOW FROM week_start) = 1`), `status` (`OPEN`, `FINALISED`), `finalised_at`, `finalised_by`, timestamps. Unique `(customer_id, week_start)`. Totals are derived:
- orders total = Σ `orders.total_amount` where `bill_id` = this bill. Orders cancelled while the bill is open are detached (`bill_id` cleared); an order cancelled after finalising stays attached as `CANCELLED` and is offset by its `ORDER_CANCELLED` credit;
- total = orders total + Σ adjustments;
- paid = Σ allocations; balance = total − paid; settlement `UNPAID`/`PARTIALLY_PAID`/`PAID` derived from these.

Totals may be cached on finalise for reporting, but the derivation is the source of truth.

**`bill_adjustments`**: `id`, `bill_id`, `amount` (negative = credit, positive = charge), `kind` (`ORDER_CANCELLED`, `CARRIED_FORWARD`, `MANUAL`), `reason`, `order_id NULL`, `related_bill_id NULL` (other side of a carry-forward pair), `created_by`, `created_at`.

**`payments`**: `id`, `customer_id`, `amount CHECK (amount > 0)`, `method` (`CASH`, `UPI`), `paid_on DATE`, `reference NULL`, `notes`, `recorded_by`, timestamps. No screenshot/proof field (ADR 0004).

**`payment_allocations`**: `payment_id`, `bill_id`, `amount CHECK (amount > 0)`; PK `(payment_id, bill_id)`. Allocations of a payment sum exactly to its amount: payments never exceed what the customer owes, so there is no unallocated remainder.

### Notifications and settings

**`notifications`**: `id`, `user_id` → `users` (a customer or an admin; admin notifications get one row per enabled admin), `type VARCHAR(30)` (to customers: `ORDER_CONFIRMED`, `ORDER_REJECTED`, `ORDER_CANCELLED`, `CHANGE_APPROVED`, `CHANGE_REJECTED`, `BILL_FINALISED`; to admins: `CUSTOMER_SIGNED_UP`, `ORDER_PLACED`, `LATE_ORDER_PLACED`, `ORDER_CANCELLED_BY_CUSTOMER`, `CHANGE_REQUESTED`), `title VARCHAR(120)`, `body VARCHAR(500)`, `link VARCHAR(200)` (a frontend route), `read_at NULL`, `created_at`. Migration V8 renamed `customer_id` to `user_id` and re-pointed it from `customers(user_id)` to `users(id)` (same ids, so existing rows are kept), and widened the type check.

**`app_settings`**: `key` (PK), `value` (text), `updated_by`, `updated_at`; parsed and validated as one typed record by the settings service. Business defaults: default deadline time (10:30), default closing time (12:00), standard Half price (60), standard Full price (80), "orders confirmed by" text (e.g. 11:00), WhatsApp contact number.

**`business_payment_settings`**: single row (`id = 1`), `upi_id`, `display_name`, `qr_object_key`, `qr_original_filename`, `qr_content_type`, `is_enabled`, `updated_by`, timestamps. Store the object key, never an arbitrary URL; storage credentials stay out of the database and frontend. Until object storage is chosen, the key has the form `db:<uuid>` and points at `stored_files`.

**`stored_files`** (interim): `id`, `content_type`, `original_filename`, `size_bytes`, `sha256`, `content BYTEA`, `created_at`. Holds the original uploaded QR bytes, served unchanged. Replaced by object storage with the hosting ADR.

`push_subscriptions` is post-MVP.

## 3. Constraints and indexes

- Unique: `users(mobile)`, `customers(customer_code)`, `refresh_tokens(token_hash)`, `delivery_areas(pincode)`, `menus(menu_date)`, `menu_items(menu_id, catalogue_item_id)`, `orders(order_number)`, `weekly_bills(bill_number)`, `weekly_bills(customer_id, week_start)`.
- Index `customer_addresses(customer_id)`, `orders(customer_id, created_at DESC)`, `orders(menu_id, status)`, `orders(menu_id, delivery_pincode, status)`, `orders(bill_id)`, `order_tiffins(order_id)`, `order_tiffin_pairs(dish_menu_item_id)`, `order_extras(order_id)`, `order_status_history(order_id, created_at)`, `payments(customer_id, paid_on)`, `payment_allocations(bill_id)`, `notifications(user_id, read_at, created_at DESC)`.
- Check positive quantities and non-negative money (except adjustment amounts).

## 4. Capacity accounting

No counter tables. Inside the order transaction, lock the menu (`SELECT … FROM menus WHERE id = ? FOR UPDATE`), then sum what is held by orders in `PLACED`, `CONFIRMED`, `DELIVERED`:
- tiffins: Σ `order_tiffins.quantity` against `menus.tiffin_limit`;
- per dish: Σ `order_tiffins.quantity` over its `order_tiffin_pairs` rows against `menu_items.item_limit`;
- per extra: Σ `order_extras.quantity` against `menu_items.item_limit`.

The same lock serialises order-number allocation (`menus.next_order_seq`). `LATE_PLACED` orders are counted only when being confirmed.

## 5. Kitchen summary

Group `CONFIRMED` + `DELIVERED` orders of a menu: tiffin counts by size; pairs per dish and per base (Σ quantity over pair rows), each base marked `BREAD` or `RICE` from its catalogue item; pieces per countable bread (pairs × `base_set_size`); extras by quantity.

## 6. Time-based transitions

Expiry (end of menu date → `EXPIRED`) and change-request lapse (closing time → `LAPSED`) must not depend on a scheduler firing on time, because free hosting may sleep. Run them as an idempotent sweep on a schedule **and** on startup, and treat overdue rows as expired/lapsed when reading.

## 7. Transactional service operations

1. `placeOrder`: caller approved; menu published; now < closing time; deadline decides `PLACED`/`LATE_PLACED`; pincode served; pairs valid (position 1 sabji/dal + bread, position 2 dal + rice); items available; limits (for `PLACED`); prices; idempotency; order number.
2. `editOrder` / `cancelOrder` (customer): only for own unconfirmed orders within the rules; edit re-checks limits.
3. `requestChange` / `decideChangeRequest`: one pending request per order; approval applies the edit atomically with limit checks.
4. `confirmOrder` (with optional price changes) / `confirmAllPlaced` / `rejectOrder`: admin only; `LATE_PLACED` confirmation re-checks limits; creates notification.
5. `markDelivered` (single, by pincode, all): attaches the order to the customer's open bill for its week (creating it if needed).
6. `cancelByAdmin`: releases limits; detaches from an open bill or creates an `ORDER_CANCELLED` adjustment on a finalised bill. The bulk form (`cancelMany`, one menu, one reason) cancels only the listed `CONFIRMED` orders of that menu in one transaction, taking per-customer billing locks in the same order as bulk delivery (customer id, then order number).
7. `finaliseBill`: freezes the bill; pulls in any negative balance from the customer's earlier finalised bills with a `CARRIED_FORWARD` adjustment pair; creates notification.
8. `recordPayment`: refuses amounts above total outstanding; allocates oldest bill first; all in one transaction.
