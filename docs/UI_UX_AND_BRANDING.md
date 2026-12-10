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

## 4a. The tiffin builder

No illustration (the earlier steel-tiffin drawing was dropped at the owner's request). The builder is plain and readable:
1. Two size cards side by side: **Half tiffin** (price, "Sabji or dal with bread") and **Full tiffin** (price, "Half tiffin + dal and rice"). Full is disabled with "Not today: needs dal and rice on the menu" when the day has no available dal or rice.
2. Steps titled with the catalogue's category names: **Sabji or dal** (with "Sabji" and "Dal" sub-labels), **Bread**, and for a Full also **Dal** and **Rice**. The picked item's name shows beside each step title.
3. Item cards: name, then "4 pieces" for breads or the description. One choice per step; tapping a picked card again clears it.
4. A summary card: size, price, "Add Half/Full tiffin to cart" (each tap adds one; no quantity stepper on the menu) (disabled until every step is picked, with a hint saying what is missing).

## 5. Customer experience

The customer should be able to:
1. Open a shared menu link (no login needed to browse).
2. Build a tiffin: choose Half or Full, then a sabji or dal and a bread (a Full adds a dal and a rice). Add extras.
3. Review cart; sign in or sign up when checking out (cart and menu date are kept).
4. See approval status if not yet approved.
5. Select a delivery address (pincode must be served).
6. Place order — no payment-method step; see order number and "Orders are confirmed by 11:00".
7. Track status: "Waiting for confirmation" → "Confirmed" (with final price) → "Delivered".
8. Cancel an unconfirmed order, or request a change to a confirmed one before the deadline.
9. See in-app notifications (the bell in the top bar; not in the side panel or on the dashboard). Unread ones are highlighted (red outline, tinted, dot, bold title); read ones are plain. Tapping one opens the page it is about and marks it read; "Mark all as read" clears the rest. Opening the list does not mark anything read. Admins get the same page at `/admin/notifications` with their own bell.
10. View the running weekly bill, balance (including negative), payments, and download the UPI QR.

Design priorities:
- The menu (today's, or the next open one) is the primary screen. A day stepper above it (same as the admin pages) moves between days; a day without a published menu says "No menu for … yet. Try another day."
- Show deadline and closing time clearly; after closing time the menu stays visible but ordering is disabled.
- Make the tiffin rule obvious: Half = sabji or dal + bread; Full = Half + dal + rice (BUSINESS_RULES §4).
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
- The Kitchen page shows three tiles (Tiffins in total, Half, Full), then one table of every item to cook with its count: dishes, breads (in pieces), rice, extras, with no category headings. It does not show money.
- Orders filterable by pincode.

Catalogue:
- Search, add and edit dishes (sabji/dal), breads (roti, puri, paratha…, with set size), rice (plain, jeera rice, pulao, biryani, khichdi…) and extras (with price); switch items off. The tiffin builder uses the same category names (Sabji, Dal, Bread, Rice).

Menu builder:
- Pick a date, then select items from the catalogue (no editing items here).
- Per item: available on/off, optional limit. Per menu: tiffin limit, deadline, closing time, late orders on/off.
- Publish with confirmation; copy-friendly for planning a whole week.

Order management:
- Each order is a card in three parts: who (name large, code and order number, Call and WhatsApp buttons), Deliver to (address on its own lines, pincode badge), Order (pairs, extras, total, the customer's note in a shaded box). Actions sit at the bottom.
- Pincode/area and address.
- Tiffins with pairs, extras, prices and total.
- Confirm (with optional tiffin price change), reject, cancel, mark delivered.
- "Confirm all placed" sits under the status filter and only on the Waiting tab; it shows a popup with total tiffins and per-dish/base counts before confirming.
- The Confirmed tab has "Mark all delivered" and "Cancel all confirmed" (asks for a reason the customers will see).
- "Mark all delivered" for a pincode or for everything.

Billing and payments:
- Weekly bills per customer; finalise; add adjustments; share on WhatsApp.
- Record payment against a customer (refused if above outstanding); list of unpaid customers.

Customers: search by name, code, mobile or pincode. Waiting for approval has tick boxes, "Approve selected" and, with nothing ticked, "Approve all"; Approved has tick boxes and "Block selected" (optional reason). Each asks for confirmation and lists who is affected.

Dates: every date field is a day stepper: a large readable date ("Thu, 10 Dec 2026") between previous/next arrows, with "Go to today" beside the label; tapping the date opens the phone's own calendar. Billing steps by week; the payment date has no arrows and cannot be in the future.

Settings is one form with one **Save changes** button at the end (order times, prices, contact, UPI name/ID/on-off). The QR image uploads as soon as it is picked. Leaving with unsaved changes asks "Save your changes?" with Save and Discard changes; Escape keeps you on the page.

On/off switches keep the same width in both states, so the switch does not jump when its text changes.

Menu vs cart: the menu has no − / + steppers. Tiffins and extras are added with an Add button (extras show "2 in cart"); quantities are changed in the cart, where − stops at 1 and **Remove** takes a line out. There is no "Connected to server" status line anywhere.

Avoid dense desktop-only tables. On mobile, use cards or compact order rows.

Navigation (both areas): a side panel with section links and the signed-in person's account pinned at the bottom. Guests get no side panel (see Entry points). From tablet width it is always visible; on phones a menu button opens it as a drawer. The notifications bell is always at the top right of the page: in the phone top bar, and in a slim bar above the page from tablet width. It is never in the side panel.

Entry points:
- `/` is the signed-in person's home: customers get their dashboard (greeting, approval status, outstanding banner, today's menu with **Order now** underneath, upcoming orders, this week's bill); admins go to `/admin`. Visitors who are not logged in go to `/login`.
- `/menu` (the next open menu) and `/menu/:date` stay public, so shared menu links and the guest cart keep working. The login page links to it ("Just looking? See the menu"). Guests see only a top bar (name, cart, Log in), no side panel; they can build a cart, and checkout asks them to log in or sign up.
- Log in and Sign up have no side panel: one centred column (logo, heading, form on a card, link to the other page), the usual phone-app pattern. Someone already signed in who opens them goes to their home.

## 7. Accessibility and usability

- Use semantic HTML.
- Provide labels for all inputs.
- Ensure keyboard navigation.
- Maintain sufficient text/background contrast.
- Do not use colour alone for status.
- Provide loading, empty, error, and success states.
- Confirm destructive or consequential actions.
- Use plain language.

### Offline

- A dark bar at the top of every screen while the phone has no connection: "You are offline. Pages already open stay visible. Ordering and saving changes need a connection." It goes away by itself when the connection returns.
- Checkout says the order will not be sent automatically and disables **Place order**. Any other save made offline fails at once with "Nothing was sent"; nothing is queued.
- The app still opens offline (from the installed app or a bookmark); screens that need data show their usual error until the connection is back.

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
