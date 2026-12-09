# ADR 0001: Separate Frontend and Spring Boot Backend

- Status: Accepted
- Date: 2026-12-09

## Context

The service expects approximately 100–300 customers and needs public menus, customer approval, configurable deadlines, late-order approval, capacity controls, delivery, weekly billing, and manual UPI reconciliation. The owner wants a backend that can be maintained and extended independently of the PWA.

## Decision

Use React + TypeScript + Vite for the PWA, Java 21 + Spring Boot for a separate REST backend, and PostgreSQL. Organize Spring Boot as a modular monolith. Use Flyway for schema migrations. Deploy frontend and backend independently.

## Rationale

- Clear separation of presentation and business logic.
- Strong fit with relational menu/order/billing data.
- Familiar Java/Spring ecosystem and testable service boundaries.
- Can add features without introducing microservices prematurely.
- PostgreSQL can be hosted independently from the application runtime.

## Consequences

Positive: backend owns authorization, business rules, transactions, and integrations; frontend can evolve independently; modules can be extracted later if justified.

Trade-offs: requires operating a backend service, database, secrets, CORS, migrations, and monitoring. Free hosting may sleep or impose resource limits; production reliability may require a paid plan.

## Rejected for MVP

- Supabase-client-centric frontend as the application backend: does not meet the decision for a separately managed Spring Boot API.
- Microservices/Kubernetes: operationally unnecessary at this scale.
- Redis: no current requirement justifies it.
