# ADR 0003: Provisional Brand and UI Direction

- Status: Accepted for MVP exploration; final brand pending
- Date: 2026-12-09

## Context

The current Narushi Tiffin Service logo has been shared as a visual reference. The user explicitly wants to decide the final logo later and keep the initial application theme similar to the current logo.

## Decision

Use a provisional warm palette inspired by the current artwork:
- Cream / pale beige background.
- Deep red primary colour.
- Turmeric yellow accent.
- Muted orange highlight.
- Warm dark brown text.

Centralize colours in CSS variables/design tokens. Use a Gujarati-compatible font such as Noto Sans Gujarati once Gujarati is added (the MVP is English only; see PRODUCT_REQUIREMENTS §3.11).

Do not treat the current logo as final or generate a replacement logo as part of normal app implementation.

## Consequences

- The first UI can have a coherent visual direction.
- Final logo and colour adjustments can be made centrally later.
- PWA icons may use temporary neutral placeholders until branding is approved.
