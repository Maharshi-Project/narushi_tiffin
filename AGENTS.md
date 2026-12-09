# Instructions for AI Coding Agents

Read this file and the relevant documents under `docs/` before implementation. Follow the accepted ADRs. If requirements conflict or an essential business rule is undecided, report the ambiguity rather than silently inventing behaviour.

## Source of truth

- `GLOSSARY.md`: domain vocabulary. Use these terms in code, UI text, issues and tests.
- `docs/PRODUCT_REQUIREMENTS.md`: product scope.
- `docs/ARCHITECTURE.md`: technology stack and module boundaries.
- `docs/DATABASE_DESIGN.md`: PostgreSQL entities and constraints.
- `docs/BUSINESS_RULES.md`: authoritative business workflows.
- `docs/UI_UX_AND_BRANDING.md`: design direction.
- `docs/MVP_ROADMAP.md`: implementation sequence.
- `docs/adr/`: accepted architecture decisions.

## Confirmed stack

- Frontend: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, TanStack Query, React Hook Form, Zod, i18next, `vite-plugin-pwa`.
- Backend: Java 21, Spring Boot, Spring Security, REST API, Spring Data JPA/Hibernate, Jakarta Bean Validation, Flyway, SpringDoc OpenAPI.
- Database: PostgreSQL.
- Tests: JUnit 5, Mockito, Testcontainers; frontend Vitest and Playwright.
- Hosting direction: Cloudflare Pages for frontend; deploy Spring Boot to a Java/container-capable host and PostgreSQL to managed PostgreSQL. Check current free-tier limits and sleep policies before selecting providers.

Do not replace this with Supabase-client-centric architecture. Supabase may be used as a managed PostgreSQL host or optional object storage, but the frontend must communicate with Spring Boot APIs, not query application tables directly.

## Non-negotiable engineering rules

1. Use a modular monolith, not microservices.
2. Spring Boot owns all business rules, authorization checks, validation, calculations, and database access.
3. Never expose database credentials, JWT signing secrets, storage credentials, or admin secrets in frontend code.
4. Enforce authorization in backend services and Spring Security; frontend route guards are only UX.
5. Public menu endpoints expose published menu data only. They must not expose customer, order, billing, admin, or internal settings data.
6. Signup creates a pending customer. Only an admin can approve or block an account. Login is mobile number + password; there is no OTP or email (ADR 0006).
7. Menu browsing and guest cart are public; order submission requires an authenticated, approved customer.
8. Revalidate deadline, closing time, account approval, pair rules, item availability, all capacity limits, prices, pincode serviceability, and totals on the server.
9. Every order needs admin confirmation (ADR 0007). `PLACED` orders hold capacity from submission; `LATE_PLACED` orders hold nothing until the admin confirms them. Changes to confirmed orders are change requests.
10. Enforce capacity atomically to prevent overselling under concurrent requests. Confirming a late order or approving an edit must re-check capacity.
11. Use `NUMERIC`/`BigDecimal` for money, never floating point as the authority.
12. Store timestamps with time zone and use `Asia/Kolkata` for business deadlines and billing dates.
13. Snapshot item names, set sizes, prices, quantities, delivery address, pincode and location charge on each order. There is no delivery fee and no payment method on orders (ADR 0005).
14. Keep weekly bills and payment transactions separate from orders. Only delivered orders are billed. Payments are recorded against the customer, may be partial or multiple, and never exceed what is owed.
15. UPI QR is an admin-uploaded original image. Provide a download action; do not redraw/re-encode the QR unnecessarily.
16. Payment proof is sent by the customer through WhatsApp and manually checked by admin. Do not build in-app screenshot upload or automated UPI verification in MVP.
17. Notification failures must not roll back committed business transactions.
18. Do not implement offline order submission or background replay in MVP.
19. The MVP is English only. Put all UI text in i18n keys so Gujarati can be added later.
20. Keep the UI mobile-first and usable by a non-technical admin.

## Code quality

- Use strict TypeScript; avoid `any`.
- Validate API inputs with Jakarta Bean Validation and frontend forms with Zod.
- Keep business logic out of controllers and UI components.
- Use DTOs; do not expose JPA entities directly.
- Use Flyway migrations for every schema change.
- Add tests for business rules, authorization, order concurrency, late approvals, billing totals, and payment recording.
- Keep `.env.example` placeholders only; never commit credentials or real customer data.

## Before finishing a task

1. Summarize files changed.
2. State tests/build commands run and results; do not claim tests passed if not run.
3. Mention migrations and environment setup required.
4. Call out unresolved assumptions.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
