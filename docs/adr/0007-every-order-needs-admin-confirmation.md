# ADR 0007: Every Order Needs Admin Confirmation

- Status: Accepted
- Date: 2026-12-09
- Supersedes: the auto-accept rule in ADR 0002 and AGENTS.md rule 9

## Context

Earlier drafts accepted orders placed before the deadline automatically and asked the admin to approve only late orders. The business wants to see and approve every order before it reaches the kitchen. With 100–300 customers, confirming orders one at a time would be too slow, and if orders didn't hold their place until confirmed, more customers could order than the kitchen can serve.

## Decision

- Every order starts unconfirmed: **Placed** if submitted before the deadline, **Late placed** if submitted after it. Only the admin moves an order to **Confirmed** (or **Rejected**).
- A Placed order **holds its place** against the tiffin limit as soon as it is submitted. A Late placed order holds nothing; it is checked against the limit, inside a transaction, when the admin confirms it.
- The admin can **confirm all** Placed orders for a menu in one action. Before confirming, a popup shows the total tiffin count and the count of each dish and base (dal, sabji, roti, rice). Confirming or rejecting single orders is still possible.
- A customer may cancel or edit an order that is not yet confirmed straight away; an edited order stays Placed.
- An edit or cancellation of a **Confirmed** order becomes a **change request**. The confirmed order stands unchanged until the admin approves the request; if the admin rejects it, nothing changes. Customers may send change requests only before the deadline, and any request still unhandled at closing time lapses.
- While a change request is waiting, the original order keeps holding its place against the tiffin limit. An edit that adds tiffins is checked against the limit when the admin approves it.

We rejected sending an edited confirmed order back to Placed: if the admin then rejected it, the customer would lose their original order.

## Consequences

- Capacity checks for placing an order count Placed + Confirmed orders. For confirming a late order, they count the same set plus the order being confirmed.
- The kitchen summary and weekly bill rely on admin actions, so the admin dashboard must make unconfirmed orders highly visible.
- The transactional and concurrency requirements in ADR 0002 still apply to placing, editing and confirming orders.
