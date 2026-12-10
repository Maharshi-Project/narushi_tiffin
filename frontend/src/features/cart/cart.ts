import { useSyncExternalStore } from 'react'

/**
 * The guest/customer cart (BUSINESS_RULES §2, §4), kept in this browser so it survives signup and login. One cart per
 * menu date; each becomes its own order at checkout. Prices shown here are standard prices only: the server
 * calculates the real price, with the location charge, at checkout.
 */

/** One dish + one base, by menu item id. */
export type Pair = { dishId: string; baseId: string }

/** A Half tiffin is one pair, a Full tiffin is two. Never more. */
export type TiffinPairs = [Pair] | [Pair, Pair]

export type CartTiffin = { key: string; pairs: TiffinPairs; quantity: number }
export type CartExtra = { extraId: string; quantity: number }
export type MenuCart = { tiffins: CartTiffin[]; extras: CartExtra[] }
export type Cart = { menus: Record<string, MenuCart> }

export const MAX_QUANTITY = 99

export const tiffinSize = (pairs: TiffinPairs) => (pairs.length === 1 ? 'HALF' : 'FULL')

/** Identical tiffins share a key, so adding the same tiffin again raises its quantity. */
export const tiffinKey = (pairs: TiffinPairs) =>
  pairs.map((p) => `${p.dishId}+${p.baseId}`).join('|')

const emptyMenuCart = (): MenuCart => ({ tiffins: [], extras: [] })
const clamp = (n: number) => Math.max(0, Math.min(MAX_QUANTITY, Math.floor(n)))

function withMenu(cart: Cart, date: string, change: (menu: MenuCart) => MenuCart): Cart {
  const next = change(cart.menus[date] ?? emptyMenuCart())
  const menus = { ...cart.menus }
  if (next.tiffins.length === 0 && next.extras.length === 0) delete menus[date]
  else menus[date] = next
  return { menus }
}

export function addTiffin(cart: Cart, date: string, pairs: TiffinPairs, quantity = 1): Cart {
  if (pairs.length < 1 || pairs.length > 2) throw new Error('A tiffin has one or two pairs')
  const key = tiffinKey(pairs)
  return withMenu(cart, date, (menu) => {
    const existing = menu.tiffins.find((t) => t.key === key)
    const tiffins = existing
      ? menu.tiffins.map((t) =>
          t.key === key ? { ...t, quantity: clamp(t.quantity + quantity) } : t,
        )
      : [...menu.tiffins, { key, pairs, quantity: clamp(quantity) }]
    return { ...menu, tiffins: tiffins.filter((t) => t.quantity > 0) }
  })
}

export function setTiffinQuantity(cart: Cart, date: string, key: string, quantity: number): Cart {
  return withMenu(cart, date, (menu) => ({
    ...menu,
    tiffins: menu.tiffins
      .map((t) => (t.key === key ? { ...t, quantity: clamp(quantity) } : t))
      .filter((t) => t.quantity > 0),
  }))
}

export function setExtraQuantity(
  cart: Cart,
  date: string,
  extraId: string,
  quantity: number,
): Cart {
  return withMenu(cart, date, (menu) => {
    const others = menu.extras.filter((e) => e.extraId !== extraId)
    const q = clamp(quantity)
    const existingIndex = menu.extras.findIndex((e) => e.extraId === extraId)
    if (q === 0) return { ...menu, extras: others }
    if (existingIndex === -1) return { ...menu, extras: [...menu.extras, { extraId, quantity: q }] }
    return {
      ...menu,
      extras: menu.extras.map((e) => (e.extraId === extraId ? { ...e, quantity: q } : e)),
    }
  })
}

export const clearMenu = (cart: Cart, date: string): Cart =>
  withMenu(cart, date, () => emptyMenuCart())

/** Tiffins plus extras across every date, for the cart badge. */
export function cartCount(cart: Cart): number {
  return Object.values(cart.menus).reduce(
    (sum, menu) =>
      sum +
      menu.tiffins.reduce((s, t) => s + t.quantity, 0) +
      menu.extras.reduce((s, e) => s + e.quantity, 0),
    0,
  )
}

/** Standard-price estimate for one menu's cart: Σ tiffins × standard price + Σ extras × price. */
export function estimateTotal(
  menu: MenuCart,
  prices: { half: number; full: number },
  extraPrice: (extraId: string) => number | undefined,
): number {
  const tiffins = menu.tiffins.reduce(
    (sum, t) => sum + t.quantity * (tiffinSize(t.pairs) === 'HALF' ? prices.half : prices.full),
    0,
  )
  const extras = menu.extras.reduce((sum, e) => sum + e.quantity * (extraPrice(e.extraId) ?? 0), 0)
  return Math.round((tiffins + extras) * 100) / 100
}

// --- Browser storage ---------------------------------------------------------------------------------------------

// v2: tiffins became (sabji or dal + bread) [+ (dal + rice)]; carts saved under the old pair rule are dropped.
const STORAGE_KEY = 'nt-cart-v2'
const empty: Cart = { menus: {} }
let current: Cart | null = null
const listeners = new Set<() => void>()

function isPair(value: unknown): value is Pair {
  const p = value as Pair
  return typeof p?.dishId === 'string' && typeof p?.baseId === 'string'
}

/** Reads the stored cart, dropping anything malformed rather than failing. */
function load(): Cart {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Cart | null
    if (!raw || typeof raw.menus !== 'object') return empty
    let cart = empty
    for (const [date, menu] of Object.entries(raw.menus)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
      for (const t of menu.tiffins ?? []) {
        const pairs = t.pairs
        if (
          Array.isArray(pairs) &&
          (pairs.length === 1 || pairs.length === 2) &&
          pairs.every(isPair)
        ) {
          cart = addTiffin(cart, date, pairs, Number(t.quantity) || 0)
        }
      }
      for (const e of menu.extras ?? []) {
        if (typeof e.extraId === 'string')
          cart = setExtraQuantity(cart, date, e.extraId, Number(e.quantity) || 0)
      }
    }
    return cart
  } catch {
    return empty
  }
}

function snapshot(): Cart {
  current ??= load()
  return current
}

export function updateCart(change: (cart: Cart) => Cart) {
  current = change(snapshot())
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch {
    // Private mode or full storage: the cart still works for this visit.
  }
  listeners.forEach((l) => l())
}

/** Empties the cart, e.g. at logout so the next person on a shared phone starts fresh. */
export const resetCart = () => updateCart(() => empty)

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      current = load()
      listener()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useCart(): Cart {
  return useSyncExternalStore(subscribe, snapshot, () => empty)
}

/** Test hook: forget the in-memory copy so the next read comes from storage. */
export function reloadCartForTests() {
  current = null
}
