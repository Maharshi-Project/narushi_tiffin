# Narushi Tiffin Service

A home-kitchen tiffin service that publishes a daily lunch menu, takes orders from approved customers, delivers them, and settles up with each customer through a weekly bill.

## People

**Customer**:
A person with an account who may order once an admin has approved them.
_Avoid_: User, client, subscriber

**Admin**:
The business operator who approves customers, confirms orders, runs menus, and records payments.
_Avoid_: Owner, staff, manager

**Guest**:
Anyone viewing a published menu without signing in; can build a cart but cannot order.
_Avoid_: Visitor, anonymous user

**Approval status**:
Whether a customer may order: Pending, Approved, Rejected, or Blocked. Only Approved customers can order.
_Avoid_: Account status, verification

## Menus and tiffins

**Catalogue**:
The standing list of every dish, base and extra the kitchen makes. Each menu is assembled by picking from it.
_Avoid_: Master menu, master items, item master

**Menu**:
The lunch offering for one business date: the dishes, bases and extras picked from the catalogue for that day. There is at most one menu per date.
_Avoid_: Daily menu (as a separate concept), meal plan

**Menu date**:
The calendar date (Asia/Kolkata) on which a menu's lunch is cooked and delivered.
_Avoid_: Order date, delivery date

**Dish**:
A curry the kitchen cooks for a menu: a sabji (such as Sev Tomato or Pata Gobi) or a dal (such as Mug Dal).
_Avoid_: Item, recipe, food, curry

**Base**:
The second half of a pair, served with a dish: a bread or a rice item. The builder shows breads and rice under their own names ("Bread", "Rice").
_Avoid_: Carb, staple, side

**Bread**:
A base made of countable pieces, such as roti, puri, paratha, thepla or bhakri. A bread has a set size.
_Avoid_: Roti (as the general term), chapati

**Rice**:
A base served by the portion rather than in pieces, such as plain rice, jeera rice, pulao, biryani or khichdi. A rice has no set size.
_Avoid_: Bhaat (in code and UI text)

**Pair**:
One dish with one base. Which pairs are allowed depends on where they sit in the tiffin: the first pair is a sabji or dal with a bread (sabji-roti, dal-roti); the second pair, only in a Full, is a dal with a rice (dal-rice). Sabji-rice is not a pair. Pairs are what tiffins are filled with and what the kitchen counts.
_Avoid_: Combo, portion

**Set**:
The fixed number of pieces of a bread served in one pair, such as 4 rotis or 5 puris. Each bread in the catalogue has its own set size; rice has none.
_Avoid_: Pair, serving

**Tiffin**:
One packed lunch box, filled with the pairs the customer chose from that day's menu.
_Avoid_: Meal, box, thali

**Tiffin size**:
Half or Full, decided by how many pairs the tiffin holds.
_Avoid_: Plan, package, variant

**Half tiffin**:
One pair: a sabji or a dal with one set of bread, such as sev tomato + roti or mug dal + roti.
_Avoid_: Mini, small

**Full tiffin**:
A Half plus one dal and one rice: first pair sabji or dal + bread, second pair dal + rice. It has the same one set of bread as a Half. Two sabji + bread pairs, or any other combination, is not a Full. A Full can only be ordered when the menu has an available dal and an available rice.
_Avoid_: Double, large

**Standard price**:
The price of a Half or Full tiffin before any location charge; the "From ₹60 / ₹80" a guest sees.
_Avoid_: Base price, MRP

**Tiffin price**:
What one tiffin on an order costs: the standard price plus any location charge, unless the admin sets a different price while confirming the order.
_Avoid_: Rate, amount

**Location charge**:
An extra amount the admin adds to tiffin prices for a specific delivery location, built into the tiffin price the customer pays rather than shown as a separate fee.
_Avoid_: Delivery fee, surcharge, delivery charge

**Extra**:
Something sold alongside tiffins, such as an extra roti or extra dal, priced on its own and not filling a tiffin.
_Avoid_: Add-on, side

**Deadline**:
The moment after which a new order for a menu is late placed instead of placed; defaults to 10:30 AM on the menu date.
_Avoid_: Cut-off

**Closing time**:
The moment after which no order of any kind can be placed for a menu, though the menu stays visible; defaults to 12:00 PM on the menu date.
_Avoid_: Cut-off, last order time

**Close ordering**:
An admin action that brings a menu's closing time forward to now, stopping all ordering including late orders.
_Avoid_: Emergency close, stop orders

**Tiffin limit**:
The maximum number of tiffins (Half or Full alike) the kitchen will take for a menu. Placed, confirmed and delivered orders count toward it; late-placed orders only once confirmed; extras never do.
_Avoid_: Capacity (alone), quota, max orders

## Delivery

**Delivery area**:
A locality the kitchen delivers to, identified by pincode. Some areas carry a location charge; there is never a separate delivery fee.
_Avoid_: Zone, location, route

## Orders

**Order**:
A customer's request for tiffins and extras from one menu, delivered to one address. A customer may hold several orders for the same menu.
_Avoid_: Booking, purchase

**Placed**:
An order submitted before the deadline, waiting for the admin to confirm it.
_Avoid_: Pending, new

**Late placed**:
An order submitted at or after the deadline, waiting for the admin to confirm it.
_Avoid_: Late request, pending approval

**Confirmed order**:
An order the admin has approved for the kitchen; confirmed orders make up the kitchen summary.
_Avoid_: Accepted order, committed order

**Delivered**:
The state of a confirmed order the admin has marked as handed over; only delivered orders are billed.
_Avoid_: Completed, fulfilled

**Change request**:
A customer's request to edit or cancel a confirmed order, sent before the deadline. The order stays as confirmed until the admin approves the request, and the request lapses if it is still unhandled at closing time.
_Avoid_: Amendment, modification

**Rejected**:
The final state of an order the admin declined to confirm.
_Avoid_: Declined, refused

**Expired**:
The final state of a late-placed order nobody confirmed or rejected by the end of its menu date; it is never billed.
_Avoid_: Timed out, lapsed

**Cancelled**:
The final state of an order withdrawn by the customer before the deadline, or by the admin at any time.
_Avoid_: Deleted, voided

## Billing

**Billing week**:
Monday to Saturday by menu date (Asia/Kolkata). There is no service on Sunday.
_Avoid_: Billing period, cycle

**Weekly bill**:
A customer's statement of every delivered order in one billing week, with amount paid and balance due. It runs live through the week and is frozen when the admin finalises it on Sunday; afterwards only bill adjustments change it. A balance below zero, which only a credit adjustment can cause, is shown to the customer as negative and deducted from their next bill.
_Avoid_: Invoice, statement, payment request

**Payment**:
Money received from a customer by cash or UPI, recorded against the customer by the admin after checking proof on WhatsApp. It is applied to the oldest unpaid bill first and can never exceed what the customer owes.
_Avoid_: Transaction, settlement, receipt

**Bill adjustment**:
A credit or charge, with a reason, applied to a weekly bill after the fact, such as crediting back an order cancelled after billing.
_Avoid_: Refund, correction, discount
