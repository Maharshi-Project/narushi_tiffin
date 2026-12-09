# ADR 0008: Same-Origin API with Tokens in HttpOnly Cookies

- Status: Accepted
- Date: 2026-12-10

## Context

ARCHITECTURE §7 chose JWT access tokens and refresh tokens, preferring HttpOnly cookies "when deployment topology permits". The PWA is hosted on Cloudflare Pages and the API on a separate host. If the browser talks to the API on a different site, its cookies are third-party cookies, which Safari on iOS blocks by default. Login would then fail on every iPhone. Storing tokens in `localStorage` instead would expose them to any XSS bug.

## Decision

- The frontend always calls the API on its **own origin** under `/api`.
  - In local development, the Vite dev server forwards `/api` to Spring Boot.
  - In production, a reverse proxy does the same: a Cloudflare Pages Function, or a custom domain shared by app and API. The choice is made with hosting.
- After login, the backend sets two **HttpOnly, SameSite=Lax** cookies (`Secure` outside local development):
  - `nt_access`: a short-lived JWT (15 minutes, HMAC-signed) with `sub` = user id, `role`, and a `pwd_change` flag. Sent only to `/api`.
  - `nt_refresh`: an opaque random token (30 days), stored only as a SHA-256 hash in `refresh_tokens`. Sent only to `/api/auth`. Every refresh rotates it. Presenting an already-used token revokes all of that user's refresh tokens (theft detection).
- State-changing requests carry Spring Security's SPA CSRF token (`XSRF-TOKEN` cookie → `X-XSRF-TOKEN` header).
- An admin password reset and a password change revoke the user's refresh tokens.

## Considered Options

- Bearer tokens in `localStorage`: rejected, because any XSS could steal them.
- Cross-site cookies with `SameSite=None`: rejected, because Safari blocks them on iOS.
- Server-side sessions (Spring Session JDBC): workable, but the docs already chose JWT. Short-lived access tokens plus revocable refresh tokens give the same practical control here.

## Consequences

- There is no CORS configuration in normal operation. Production hosting must provide a same-origin `/api` path.
- Approval status and role changes reach the user within 15 minutes through the token. Ordering checks read approval status from the database on every order operation anyway.
- Phones on the local network reach the API through the Vite dev server, so no IP address needs configuring.
