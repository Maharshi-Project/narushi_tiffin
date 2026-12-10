import {
  addTiffin,
  type Cart,
  type MenuCart,
  setExtraQuantity,
  type TiffinPairs,
} from '../cart/cart'
import { newUuid } from '@/lib/uuid'
import type { Order, OrderDraft } from './api'

/** An order's lines as a one-day cart, so the cart's editing functions can change them. */
export function orderToCart(order: Order): Cart {
  let cart: Cart = { menus: {} }
  for (const t of order.tiffins) {
    const pairs = t.pairs.map((p) => ({ dishId: p.dishId, baseId: p.baseId })) as TiffinPairs
    cart = addTiffin(cart, order.menuDate, pairs, t.quantity)
  }
  for (const e of order.extras) {
    cart = setExtraQuantity(cart, order.menuDate, e.menuItemId, e.quantity)
  }
  return cart
}

export function toDraft(menu: MenuCart, addressId: string, note: string): OrderDraft {
  return {
    addressId,
    note: note.trim() || null,
    tiffins: menu.tiffins.map((t) => ({ pairs: t.pairs, quantity: t.quantity })),
    extras: menu.extras.map((e) => ({ menuItemId: e.extraId, quantity: e.quantity })),
  }
}

/** A fresh idempotency key per checkout attempt, kept across retries of the same attempt (BUSINESS_RULES §14). */
export function checkoutKey(date: string): string {
  const name = `nt-checkout-${date}`
  try {
    const existing = sessionStorage.getItem(name)
    if (existing) return existing
    const key = newUuid()
    sessionStorage.setItem(name, key)
    return key
  } catch {
    return newUuid()
  }
}

export function forgetCheckoutKey(date: string) {
  try {
    sessionStorage.removeItem(`nt-checkout-${date}`)
  } catch {
    // Nothing stored.
  }
}
