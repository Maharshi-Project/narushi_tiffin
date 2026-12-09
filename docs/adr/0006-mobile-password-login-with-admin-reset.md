# ADR 0006: Mobile Number and Password Login, Admin-Issued Resets

- Status: Accepted
- Date: 2026-12-09

## Context

Customers are mostly WhatsApp users, many of whom don't use email. Phone OTP needs a paid SMS provider. Every new account already needs manual admin approval, and that approval already proves the person is a real customer, which is what OTP would otherwise be for.

## Decision

Customers sign up and log in with their **mobile number and a password** (Spring Security, BCrypt/Argon2, JWT as in ARCHITECTURE §7). There is no OTP and no email. When someone forgets their password, the admin issues a temporary password from the admin panel and sends it on WhatsApp; the customer must change it at next login.

## Considered Options

- Phone OTP: rejected for MVP because of ongoing per-SMS cost; it can be added later without changing who a customer is.
- Email + password: rejected; many customers don't use email.
- Google sign-in: rejected; adds a third-party dependency and isn't universal among customers.

## Consequences

- The mobile number is the unique login identifier and is stored in one normalized format (+91…).
- Nothing in the system verifies the number itself; admin approval is the only check.
- The admin panel needs a "reset password" action and the user record needs a "must change password" flag.
