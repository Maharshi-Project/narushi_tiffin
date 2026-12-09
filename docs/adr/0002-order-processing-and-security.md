# ADR 0002: Transactional Order Processing and Authorization

- Status: Accepted; auto-accepting orders placed before the deadline is superseded by ADR 0007 (every order needs admin confirmation)
- Date: 2026-12-09

## Context

Orders affect food preparation and limited capacity. Normal orders should be accepted automatically before deadline, while late requests require admin approval. Concurrent requests must not oversell capacity.

## Decision

Spring Boot service methods execute order creation and late-order approval inside PostgreSQL transactions. Spring Security authenticates users; backend services verify customer approval and admin role. Use row locks or equivalent conditional updates for overall and per-item capacity. Enforce idempotency for order submission.

Public menu endpoints remain unauthenticated and return published menu data only. Guests may maintain a local cart but cannot submit orders.

## Consequences

- Transactional implementation and concurrency tests are required.
- Late requests remain pending and do not consume committed capacity until approval.
- Approval rechecks availability and capacity.
- Frontend route guards are not security controls.
