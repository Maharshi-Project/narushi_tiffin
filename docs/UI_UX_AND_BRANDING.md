# UI, UX and Brand Direction

## 1. Brand status

The attached current Narushi Tiffin Service logo is a **temporary visual reference only**. The final logo and brand identity will be decided later.

Do not:
- Treat the current logo artwork as final.
- Create a new logo without a separate request.
- Put the logo into every component as a hard dependency.
- Use the logo image as the only source of brand colours.

The first UI can use a provisional palette inspired by the current artwork. Keep colours in design tokens so they can be changed easily when the final identity is approved.

## 2. Provisional colour direction

The current logo suggests a warm, homemade-food identity:
- Warm cream / pale beige background.
- Deep brick red for prominent text and primary actions.
- Turmeric yellow as a food-related accent.
- Muted orange for small highlights.
- Dark warm brown for body text.

Suggested starting tokens (approximate visual direction, not official brand values):

```css
:root {
  --color-background: #F6E8CF;
  --color-surface: #FFF9EF;
  --color-primary: #A71920;
  --color-primary-hover: #86141A;
  --color-accent: #E2C52D;
  --color-accent-warm: #E88932;
  --color-text: #392A24;
  --color-muted: #6E5D51;  /* darkened from #806F62 for 4.5:1 contrast on cream */
  --color-border: #E6D5B9;
  --color-success: #39734B;
  --color-danger: #B3261E;

  /* Stainless steel: used only to draw the tiffin in the builder. */
  --color-steel-light: #EEF0F2;
  --color-steel: #C9CDD1;
  --color-steel-dark: #8C939A;
  --color-steel-ink: #3F464D;
}
```

Use CSS variables/design tokens rather than hardcoding colours across components. Check contrast; the yellow accent should not be used for small text on a cream background.

## 3. Visual style

Desired feel:
- Warm, welcoming, homemade, trustworthy.
- Clean and contemporary rather than ornate.
- Spacious layouts and clear hierarchy.
- Food photography should be optional and not block menu publishing.
- Avoid excessive gradients, glassmorphism, animations, and overly decorative cards.
- Use rounded corners modestly.
- Use clear status labels and accessible colour contrast.

## 4. Typography

- One family everywhere: **Anek Gujarati** (Ek Type, Mumbai; SIL OFL), self-hosted. It covers Latin and Gujarati, so Gujarati needs no second family. Its width axis is part of the identity: the menu's day name is set wide and heavy (`font-wide`, 125%) like the kitchen's board; page titles are slightly wide (`page-title`, 112.5%); body text is normal width.
- The MVP is English only, so the app ships a trimmed copy: Latin plus the ₹ sign, weights 400–800, widths 100–125% (about 60 KB, built by `frontend/scripts/subset-font.py`). Add the Gujarati subset as its own `@font-face` with a `unicode-range` when Gujarati arrives.
- Keep all UI text in i18n keys and avoid layouts that assume short English strings, so Gujarati (e.g. Noto Sans Gujarati) can be added later.
- Do not rely on font weight alone to communicate status.

## 4a. Signature element: the tiffin

The tiffin builder draws a stacked steel tiffin (handle, lid, side rods, one tier per pair). Picking a dish and a base fills a tier; a dashed place below offers the second pair ("make it Full"); a third tier never appears. Half/Full and their "from" prices sit under it, the current size outlined. This is the one illustrated, memorable element: keep everything else quiet (plain lists, few cards, no decoration), and keep the admin area a plain tool without illustration.

## 5. Customer experience

The customer should be able to:
1. Open a shared menu link (no login needed to browse).
2. Build a tiffin pair by pair: pick a dish and a base; after the first pair, "Add another pair to make it Full". Add extras.
3. Review cart; sign in or sign up when checking out (cart and menu date are kept).
4. See approval status if not yet approved.
5. Select a delivery address (pincode must be served).
6. Place order — no payment-method step; see order number and "Orders are confirmed by 11:00".
7. Track status: "Waiting for confirmation" → "Confirmed" (with final price) → "Delivered".
8. Cancel an unconfirmed order, or request a change to a confirmed one before the deadline.
9. See in-app notifications (bell + list).
10. View the running weekly bill, balance (including negative), payments, and download the UPI QR.

Design priorities:
- The menu (today's, or the next open one) is the primary screen; tomorrow's and later published menus are one tap away.
- Show deadline and closing time clearly; after closing time the menu stays visible but ordering is disabled.
- Make the pair rule obvious: one dish + one base per pair; never allow a third item.
- Show standard "From ₹60 / ₹80" prices to guests and the customer's actual tiffin price (with location charge) once signed in.
- Show sold-out states per tiffin and per dish.
- Keep cart access visible and checkout short. Use large tap targets.
- Show an "Outstanding from last week" banner when a previous bill is unpaid.
- Do not force customers to install the PWA before using it in the browser.

## 6. Admin experience

Admin tasks should be possible from a phone.

Primary admin dashboard:
- Today's tiffin count and order value.
- Deadline/closing-time state, with a quick "Close ordering" action.
- Warnings: "N unconfirmed orders" (from the deadline) and "N confirmed orders not marked delivered" (from the next day).
- Pending change requests.
- Kitchen summary: tiffins (Half/Full), pairs per dish and base, pieces (e.g. Roti 58 pairs = 232 rotis), extras.
- Orders filterable by pincode.

Catalogue:
- Search, add and edit dishes (sabji/dal), bases (with set size) and extras (with price); switch items off.

Menu builder:
- Pick a date, then select items from the catalogue (no editing items here).
- Per item: available on/off, optional limit. Per menu: tiffin limit, deadline, closing time, late orders on/off.
- Publish with confirmation; copy-friendly for planning a whole week.

Order management:
- Customer name and phone with a WhatsApp button.
- Pincode/area and address.
- Tiffins with pairs, extras, prices and total.
- Confirm (with optional tiffin price change), reject, cancel, mark delivered.
- "Confirm all" shows a popup with total tiffins and per-dish/base counts before confirming.
- "Mark all delivered" for a pincode or for everything.

Billing and payments:
- Weekly bills per customer; finalise; add adjustments; share on WhatsApp.
- Record payment against a customer (refused if above outstanding); list of unpaid customers.

Avoid dense desktop-only tables. On mobile, use cards or compact order rows.

Navigation (both areas): a side panel with section links and the signed-in person's account pinned at the bottom (guests see Log in / Sign up there). From tablet width it is always visible; on phones a menu button opens it as a drawer.

## 7. Accessibility and usability

- Use semantic HTML.
- Provide labels for all inputs.
- Ensure keyboard navigation.
- Maintain sufficient text/background contrast.
- Do not use colour alone for status.
- Provide loading, empty, error, and success states.
- Confirm destructive or consequential actions.
- Use plain language.

## 8. Logo replacement readiness

When the final logo is approved:
- Replace the temporary asset in one central location.
- Update PWA icons and favicon.
- Revisit colour tokens based on the approved identity.
- Check splash/install appearance on Android and iOS.
- Do not assume the current square logo crop is suitable for every icon format.


## Payment UI requirements

- Show the current business UPI QR image on the customer bill/payment screen when enabled.
- Provide a clear **Download UPI QR** action that downloads the original uploaded image.
- Display configured business name and UPI ID as text alongside the QR.
- Explain that payment happens in the customer's UPI app and the screenshot must be sent through WhatsApp.
- Do not include an in-app screenshot upload control in the MVP.
- Admin payment settings must support uploading/replacing and previewing the QR image.

## 9. Mobile platform rules (iOS and Android)

Every screen must work in Safari on iPhone and Chrome on Android, in the browser and as an installed PWA. `frontend/e2e/mobile.spec.ts` checks these on iPhone SE (320px), iPhone 15 (portrait and landscape), Galaxy S9+ (320px) and Pixel 7 in WebKit and Chromium; extend it when adding screens.

- **No sideways scrolling** at 320px wide. Use `max-w-*` containers and `overflow-wrap`; tables become cards on mobile.
- **Tap targets at least 44px** high/wide (Apple 44pt; Android recommends 48dp). Use `min-h-11` on links and buttons.
- **Form fields at least 16px** text, or iOS zooms the page on focus (enforced globally in `index.css`).
- **Never disable zoom** (`user-scalable=no`, `maximum-scale`).
- **Safe areas:** the viewport uses `viewport-fit=cover` and `body` pads by `env(safe-area-inset-*)`. Fixed or sticky bars (e.g. a bottom cart bar) must add the bottom inset themselves.
- **Full-height layouts use `dvh`**, not `vh`, so the mobile address bar does not cut content off.
- **One small font download:** only the trimmed Anek file (~60 KB, English + ₹), cached by the PWA; `font-display: swap` shows system text until it arrives. An e2e check fails if fonts on the menu page exceed 80 KB, e.g. if the 450 KB Gujarati file starts loading.
- **Install icons** are generated at build time from `frontend/public/logo.svg` (Android 192/512 + maskable, iOS 180 apple-touch-icon, favicon). Replace that one file when the final logo is approved.
- **Test on real devices before launch:** add to home screen on an iPhone and an Android phone and check the standalone window, status bar and keyboard behaviour.
