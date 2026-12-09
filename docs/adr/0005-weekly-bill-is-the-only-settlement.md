# ADR 0005: The Weekly Bill Is the Only Way Orders Are Settled

- Status: Accepted
- Date: 2026-12-09
- Amends: ADR 0004

## Context

Early drafts stored a payment method (`CASH`/`UPI`) on each order while also rolling every order into a weekly bill. A cash-on-delivery order would then also appear as owed on the weekly bill, so it would be counted twice. In practice the business settles every customer weekly over WhatsApp, and customers sometimes pay before the week ends.

## Decision

Orders carry no payment method and are never paid individually. Every confirmed order is settled through the customer's weekly bill. The method (cash or UPI) is recorded on the **Payment**, which the admin records against the **customer**, not against a single order or bill.

## Consequences

- Checkout has no payment-method step.
- `orders.payment_method` is removed; `payments` references the customer and stores the method.
- Cash handed over at the door is recorded as a Payment like any UPI transfer.
- How a customer-level payment is applied to bills (oldest first, credit for overpayment) is decided separately.
