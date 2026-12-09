# ADR 0004: Weekly Billing and Manual UPI Reconciliation

- Status: Accepted; amended by ADR 0005 (orders carry no payment method; payments are recorded against the customer)
- Date: 2026-12-09

## Context

The current process is weekly: the operator sends each customer a bill and UPI QR through WhatsApp; the customer pays and sends a screenshot in WhatsApp; the operator manually verifies and records the payment.

## Decision

The PWA generates and displays weekly customer bills. Admin uploads the original UPI QR image; customers can view and download it in the PWA. Customers pay outside the app and send screenshots through WhatsApp. Admin manually records verified payments in the PWA. Support partial payments and multiple payment records.

Do not implement payment gateway, in-app screenshot upload, automated UPI verification, or automated WhatsApp Business API in MVP.

## Consequences

- Payment tracking is simpler and follows the existing business process.
- `customer_bills` and `payments` remain separate from `orders`.
- QR image must be stored safely and downloadable without altering its encoded content.
- Admin remains responsible for checking the WhatsApp screenshot before recording payment.
