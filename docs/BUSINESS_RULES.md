# Business Rules and Workflows

This document is authoritative for business behaviour. Backend services must enforce these rules; frontend checks are advisory only. Terms are used exactly as defined in [`GLOSSARY.md`](../GLOSSARY.md).

## 1. Timezone, deadline and closing time

- Business timezone: `Asia/Kolkata`. Backend/database clock is authoritative.
- Each menu has two moments, stored as `TIMESTAMPTZ`:
  - **Deadline** (default 10:30 AM on the menu date): orders submitted before it are **Placed**; from it onwards they are **Late placed**.
  - **Closing time** (default 12:00 PM on the menu date): from it onwards no order of any kind can be submitted. The menu stays visible.
- Admin can change both defaults (for future menus) and override either for a single menu. Deadline must not be after closing time.
- **Close ordering** moves a menu's closing time to now.
- Admin can disable late orders for a menu; then submissions between deadline and closing time are refused with a clear message.

## 2. Public menu and authentication

- Published menu links are public; guests see dishes, bases, extras, standard prices ("From ₹60 / ₹80") and sold-out state without signing in.
- Guests may build a local cart (kept in the browser, one per menu date); menu date and cart are preserved through signup/login and cleared at logout.
- Signup collects full name, mobile number, password and a first address (optional label such as Home/Office/Work, house/building number, society/company name, locality, city area, pincode). Customers add, edit, label and choose their default address in their account.
- Login is mobile number + password (ADR 0006). Forgotten passwords are reset by an admin issuing a temporary password, which the customer must change at next login. Nobody can read a password.
- New accounts are `PENDING`; only `APPROVED` customers may order. `REJECTED` and `BLOCKED` customers cannot order. Blocking keeps existing orders and bills.
- The admin may approve several pending customers, or block several approved customers (with one optional note), at once. Customers not in the required status are skipped, never changed.
- Public menu endpoints must never expose customer, order, billing, admin or internal settings data.

## 3. Catalogue and menus

- The **catalogue** holds every dish (kind `SABJI` or `DAL`), base and extra (kind `EXTRA`). A base is either a bread (kind `BREAD`, e.g. Roti, Puri, Paratha, Thepla, Bhakri) or a rice (kind `RICE`, e.g. Plain rice, Jeera rice, Pulao, Biryani, Khichdi). The builder shows them by category: Sabji, Dal, Bread, Rice.
  - Only breads may have a **set** size (pieces per pair, e.g. Roti 4, Puri 5); rice never has one.
  - Extras have a single price, the same in every delivery area.
- Catalogue items are created and edited only in the Catalogue section. They are never deleted, only switched off. Edits affect future menus only; orders keep their own copies.
- One **menu** per date (lunch only). Lifecycle: `DRAFT` → `PUBLISHED`. Draft menus are admin-only; published menus are public. Menus may be published days ahead (e.g. a whole week).
- The admin builds a menu by selecting catalogue items. Per menu, each selected item has an on/off switch and an optional limit (pairs for dishes, quantity for extras). The menu builder cannot edit catalogue items.
- Only switched-on catalogue items can be added to a menu; an item switched off later stays on menus that already have it. Limits apply to dishes and extras, not breads or rice.
- Publishing needs at least one available dish (a sabji or a dal) and at least one available bread, so a Half can always be ordered; rice alone is not enough. Without an available dal and an available rice the menu offers Half tiffins only. Publishing is one-way (there is no unpublish); publishing again changes nothing. Menus for past dates cannot be changed.
- Close ordering applies to a published menu whose closing time is still ahead; the deadline moves back with it if needed.
- Customers see an item switched off for the day, or with a limit of zero, as "Sold out".
- Once a menu has orders, a selected item can only be switched unavailable, never removed. Existing orders stand; the app lists the affected customers so the admin can contact them. New orders cannot pick that item.

## 4. Tiffins and orders

- A **pair** is exactly one dish + one base (a bread or a rice). Two bases (roti + rice) or two dishes (sabji + dal) are not a pair.
- A **Half** tiffin is one pair: a sabji or a dal + a bread (one set).
- A **Full** tiffin is a Half plus one dal and one rice, stored as two pairs in this order: pair 1 = sabji or dal + bread; pair 2 = dal + rice. The bread in a Full is the same one set as in a Half; the second pair has rice, not more bread.
  - Allowed: sev tomato + roti (Half); mug dal + roti (Half); sev tomato + roti, mug dal + rice (Full); mug dal + roti, mug dal + rice (Full).
  - Not allowed: sabji + rice as a Half; two sabji + bread pairs (or any other two pairs) as a Full; a Full with the dal + rice pair first.
  - A Full can be ordered only when the day's menu has an available dal and an available rice.
- Customers build a tiffin one pair at a time; a tiffin can never have three items or more than two pairs.
- The server checks these rules on every order, edit before the deadline and edit change request (same rule everywhere); a wrong item is reported against that pair's dish or base (`tiffins[i].pairs[j].dishId` / `baseId`), e.g. "Choose a dal from this day's menu".
- An **order** belongs to one menu and one address and holds one or more tiffin lines (identical tiffins grouped with a quantity) plus optional extras. A customer may have several orders for the same menu.
- Orders carry no payment method; every order is settled through the weekly bill (ADR 0005).

## 5. Pricing

- **Standard price** per tiffin size, set in settings (default Half ₹60, Full ₹80).
- **Location charge** per delivery area (pincode), default ₹0, added to every tiffin (Half and Full alike), never to extras. It is built into the tiffin price, not shown as a separate fee. There is no delivery fee.
- **Tiffin price** = standard price + location charge, unless the admin changes it while confirming (§7).
- Order total = Σ (tiffin price × quantity) + Σ (extra price × quantity).
- Backend calculates all amounts with decimal arithmetic (`BigDecimal` / `NUMERIC`). Orders store item names, set sizes, prices, address and location charge as snapshots; later edits never change existing orders or bills.

## 6. Delivery areas

- A **delivery area** is one pincode, named by the admin (e.g. "380015 · Satellite"), with an optional location charge, and can be switched off.
- Locality and city area are address text for the delivery person only.
- A customer may sign up with a pincode the business does not serve yet; the approval card flags "New pincode". The admin adds the pincode before approving.
- Checkout is refused for an address whose pincode is not an active delivery area.
- Admin filters orders and marks deliveries by pincode. No route optimisation or ETA in MVP.

## 7. Order lifecycle (ADR 0007)

```
PLACED ──────┐
             ├──► CONFIRMED ──► DELIVERED
LATE_PLACED ─┘
Final states: REJECTED, CANCELLED, EXPIRED
```

- `PLACED`: submitted before the deadline, waiting for admin confirmation.
- `LATE_PLACED`: submitted between deadline and closing time (if late orders are enabled), waiting for admin confirmation.
- `CONFIRMED`: approved by the admin; goes into the kitchen summary.
- `DELIVERED`: marked handed over by the admin; only delivered orders are billed.
- `REJECTED`: admin declined to confirm (reason optional, shown to customer).
- `CANCELLED`: withdrawn by the customer (unconfirmed order, or approved cancel request) or by the admin at any time.
- `EXPIRED`: still `PLACED` or `LATE_PLACED` when its menu date ends. Never billed.

Confirmation:
- **Every order needs admin confirmation**, including those placed before the deadline.
- Admin confirms or rejects single orders. On the single-order confirm screen the admin may change the price of each tiffin line (optional reason). Extras stay at catalogue price. After confirmation the price is fixed, apart from bill adjustments.
- **Confirm all** confirms every `PLACED` order of a menu at their current prices, after a popup showing the total tiffin count and the count of each dish and base. `LATE_PLACED` orders are confirmed individually because each needs a capacity check.
- The admin dashboard warns "N unconfirmed orders" from the deadline onwards, and "N confirmed orders not marked delivered" from the following day.

Delivery:
- Admin marks orders delivered one at a time, for one pincode, or for everything confirmed on a menu.
- A confirmed order nobody marks delivered stays `CONFIRMED` and unbilled; it never changes on its own.

Customer edits and cancellations:
- A customer may **cancel** an unconfirmed order (`PLACED` or `LATE_PLACED`) at any time before it is confirmed. A `PLACED` order may be **edited** before the deadline and stays `PLACED`. A `LATE_PLACED` order can be cancelled but not edited.
- An edit or cancellation of a `CONFIRMED` order becomes a **change request**, which customers can send only before the deadline. The confirmed order stands unchanged until the admin approves; rejecting leaves it unchanged. A request still pending at closing time **lapses**. At most one pending change request per order.
- After the deadline, only the admin can cancel a confirmed or delivered order (reason required).
- **Bulk cancel**: the admin can cancel several confirmed orders of one menu at once with one reason the customers will see (e.g. the kitchen cannot cook that day). Of the orders listed, only those still `CONFIRMED` on that menu are cancelled, each exactly like a single admin cancellation (pending change request lapses, status history, "order cancelled" notification); the rest are left alone.

Decisions taken while building (Milestone 3):
- Only `PLACED` orders can be edited, and only before the deadline; edits are re-priced and re-checked against limits.
- Approving an edit change request re-prices the order at the current standard price + location charge. A price the admin set at confirmation is replaced; the admin can add a bill adjustment if needed.
- **Confirm all** confirms exactly the orders listed in its popup; an order placed or cancelled after the popup opened is left alone.
- With late orders switched off, a submission after the deadline is refused with "Orders for this day closed at …".
- Unconfirmed orders expire at midnight (Asia/Kolkata) after their menu date.
- A blocked or rejected customer's existing orders stand; they can still cancel unconfirmed ones but cannot place, edit or request changes.
- Admins always land on the dashboard after logging in.

Every status transition must be authorised and atomic, update `updated_at`, and append status history. Orders are never deleted.

## 8. Capacity and sold-out

- **Tiffin limit** (optional, per menu): maximum number of tiffins, Half and Full each counting one; extras never count.
- **Dish limit** (optional, per menu item): maximum pairs using that dish. **Extra limit** (optional): maximum quantity of that extra.
- Orders in `PLACED`, `CONFIRMED` and `DELIVERED` hold their share of every limit from the moment they are submitted. `LATE_PLACED` orders hold nothing; they are checked against current limits, in a transaction, when the admin confirms them.
- A pending change request does not release the original order's share. An edit that adds tiffins, pairs or extras is checked against the limits when approved.
- Rejected, cancelled and expired orders release their share.
- Concurrent submissions and confirmations must never oversell: lock the menu row (`SELECT … FOR UPDATE`) and sum committed quantities in the same transaction.
- Admin may change limits at any time. Lowering a limit below what is already held keeps existing orders valid and blocks further quantity.
- When a limit is reached, customers see a sold-out message, e.g. "Sorry! Today's tiffins are sold out. Thank you for your support!", or a per-dish "Sold out" label.

## 9. Kitchen summary

For a menu, from `CONFIRMED` and `DELIVERED` orders:
- Tiffin count (total, Half, Full).
- Pairs per dish (e.g. Sev Tomato 34, Pata Gobi 12, Mug Dal 41).
- Pairs per base, marked bread or rice, and pieces for breads with a set size (pairs × set size, e.g. Roti 58 pairs = 232 rotis).
- Extras by quantity.

The confirm-all popup shows the same counts for the orders about to be confirmed.

## 10. Weekly billing (ADR 0004, ADR 0005)

- **Billing week**: Monday to Saturday by menu date, `Asia/Kolkata`. No Sunday service.
- A customer's weekly bill exists automatically once they have a delivered order in that week. An order joins the bill when marked delivered and leaves it if cancelled while the bill is still open.
- The bill is **open** (running live and visible to the customer) during the week. The admin **finalises** it, typically on Sunday, which freezes it, then shares it on WhatsApp.
- After finalising, only **bill adjustments** change the total:
  - Cancelling an order on a finalised bill automatically adds a credit adjustment for that order's amount.
  - The admin may add a manual credit or charge with a reason.
- A finalised bill's balance below zero (only a credit can cause it) is shown to the customer as negative. When the customer's next bill is finalised, the negative balance is carried into it automatically: a matching pair of adjustments zeroes the old bill and deducts the amount from the new one.
- A bill is `UNPAID`, `PARTIALLY_PAID` or `PAID` based on payments applied; never marked paid only because the customer says so.
- Nothing happens automatically when a bill stays unpaid. The customer sees an "Outstanding from last week" banner; the admin sees a list of customers with unpaid bills and may block anyone by hand.

## 11. Payments and UPI QR

- The admin records a **payment** against the customer after checking proof: amount, date, method (`CASH`/`UPI`), optional reference and notes.
- A payment is applied to the customer's oldest unpaid bills first (open bills included, so customers can pay before finalising).
- **A payment can never exceed what the customer owes.** Overpayments are refused; the customer settles them with the admin by phone.
- Admin uploads the original business UPI QR image and configures display name/UPI ID. Customers can view and download the original image from the bill screen. Never reconstruct or redraw the QR.
- Customers pay in their own UPI app and send the screenshot on WhatsApp. No in-app screenshot upload, payment gateway, UPI deep-link initiation or automated verification in MVP.

Decisions taken while building (Milestone 4):
- An order can be marked delivered from its menu date onwards, never before. Marking delivered or cancelling closes any pending change request on that order (it lapses).
- The admin can cancel `PLACED`, `LATE_PLACED`, `CONFIRMED` and `DELIVERED` orders; a reason is always required and is shown to the customer in the order and the notification.
- Cancelling a delivered order on an **open** bill takes it off the bill; a bill left with no orders is deleted. On a **finalised** bill the order stays listed as cancelled and an automatic credit for its total is added.
- A bill can be finalised only after its week's Saturday and only when no order of that customer's week is still waiting (`CONFIRMED`, or unconfirmed with a menu date not yet past). "Finalise ready bills" finalises every bill that qualifies and lists the others with the reason.
- An order delivered into a week whose bill is already finalised is refused (`BILL_FINALISED`); the admin corrects it with a manual charge instead.
- Manual credits and charges can be added to open and finalised bills.
- "Owed" is the net of all the customer's bill balances, so an unused credit lowers what they owe; "overdue" is what is left on finalised bills. The payment amount defaults to what is owed and cannot be more.
- Payments cannot be edited or deleted in the MVP; a mistake is corrected with a bill adjustment.
- Payment dates cannot be in the future.
- Payments and bill changes for one customer are serialised with a per-customer database lock, so two admins recording at once cannot overpay.
- The UPI QR is stored in the database (original bytes, PNG/JPEG/WebP up to 2 MB) until object storage is chosen with the hosting ADR. The QR is shown to customers only when the admin turns it on, and turning it on needs an uploaded image.

## 12. Notifications and WhatsApp

- **In-app notifications** for customers (bell icon + list, seen next time the customer opens the app) for: order confirmed (with final price), order rejected, order cancelled by admin, change request approved/rejected, weekly bill finalised.
- **Admin notifications**: every enabled admin gets their own copy (each admin reads their own) for customer actions only, never for what an admin did:

  | Type | When | Title | Body | Opens |
  |---|---|---|---|---|
  | `CUSTOMER_SIGNED_UP` | a customer signs up (pending) | New signup | {name} ({customer code}) is waiting for approval. | `/admin/customers` |
  | `ORDER_PLACED` | an order is placed before the deadline | New order {number} | {name}: {n} tiffin(s) for {day}. | `/admin/orders?date={date}` |
  | `LATE_ORDER_PLACED` | an order is placed after the deadline | Late order {number} | {name} ordered after the deadline for {day}. Confirm or reject it. | `/admin/orders?date={date}` |
  | `ORDER_CANCELLED_BY_CUSTOMER` | a customer cancels their unconfirmed order | Order {number} cancelled | {name} cancelled their order for {day}. | `/admin/orders?date={date}&show=CLOSED` |
  | `CHANGE_REQUESTED` | a customer asks to change or cancel a confirmed order | Change request for {number} | {name} asked to change (or cancel) their order for {day}. | `/admin/change-requests` |

  {day} is the menu date in `Asia/Kolkata`, e.g. "Thu, 10 Dec".
- Unread notifications are highlighted; tapping one opens its link and marks that one read; "Mark all as read" clears the rest. Each user only ever sees and marks their own.
- The checkout success screen tells the customer when orders are usually confirmed (configurable, e.g. "by 11:00").
- The admin order list shows customer name and phone with a WhatsApp button and prefilled text for rejections and cancellations.
- Push notifications and automated WhatsApp Business API are post-MVP.
- Notification failure must not undo a committed order, confirmation, bill or payment: notifications are written after the business transaction commits, in their own transaction.

## 13. Numbering

- Order number: menu date + running number for that date, e.g. `091224-017`.
- Bill number: ISO week + year + customer code, e.g. `W50-2026-C0142`.

## 14. Duplicate submissions and failures

- Checkout includes an idempotency key; a repeated request with the same customer/key must not create a duplicate order.
- If the client times out, query order state before asking the customer to resubmit.
- Show success only after the backend confirms the committed transaction.
