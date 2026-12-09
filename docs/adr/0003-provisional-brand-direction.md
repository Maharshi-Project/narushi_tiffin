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

Centralize colours in CSS variables/design tokens. Typeface: Anek Gujarati, self-hosted and trimmed to English + ₹ for the MVP; it already covers Gujarati for later (PRODUCT_REQUIREMENTS §3.11). Stainless-steel greys are added only for the tiffin drawing (UI_UX_AND_BRANDING §4a). Amended 2026-12-10: replaces the earlier "system fonts / Noto Sans Gujarati later" note.

Do not treat the current logo as final or generate a replacement logo as part of normal app implementation.

## Consequences

- The first UI can have a coherent visual direction.
- Final logo and colour adjustments can be made centrally later.
- PWA icons may use temporary neutral placeholders until branding is approved.
