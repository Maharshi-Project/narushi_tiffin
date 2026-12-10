import { afterEach, describe, expect, it } from 'vitest'
import {
  addTiffin,
  type Cart,
  cartCount,
  clearMenu,
  estimateTotal,
  reloadCartForTests,
  resetCart,
  setExtraQuantity,
  setTiffinQuantity,
  tiffinSize,
  updateCart,
} from './cart'

const day = '2026-12-10'
const sabjiRoti = { dishId: 'sabji', baseId: 'roti' }
const dalRice = { dishId: 'dal', baseId: 'rice' }
const empty: Cart = { menus: {} }

describe('cart', () => {
  afterEach(() => {
    resetCart()
    localStorage.clear()
    reloadCartForTests()
  })

  it('one pair is a Half tiffin, two pairs a Full one', () => {
    expect(tiffinSize([sabjiRoti])).toBe('HALF')
    expect(tiffinSize([sabjiRoti, dalRice])).toBe('FULL')
  })

  it('groups identical tiffins and keeps different ones apart', () => {
    let cart = addTiffin(empty, day, [sabjiRoti, dalRice])
    cart = addTiffin(cart, day, [sabjiRoti, dalRice], 2)
    cart = addTiffin(cart, day, [dalRice, sabjiRoti])
    cart = addTiffin(cart, day, [sabjiRoti])
    expect(cart.menus[day]!.tiffins.map((t) => t.quantity)).toEqual([3, 1, 1])
    expect(cartCount(cart)).toBe(5)
  })

  it('never holds more than two pairs in a tiffin', () => {
    expect(() =>
      addTiffin(empty, day, [sabjiRoti, dalRice, sabjiRoti] as unknown as [typeof sabjiRoti]),
    ).toThrow()
  })

  it('drops lines at zero and the whole day when it is empty', () => {
    let cart = addTiffin(empty, day, [sabjiRoti])
    cart = setExtraQuantity(cart, day, 'jamun', 2)
    const key = cart.menus[day]!.tiffins[0]!.key
    cart = setTiffinQuantity(cart, day, key, 0)
    expect(cart.menus[day]!.tiffins).toEqual([])
    cart = setExtraQuantity(cart, day, 'jamun', 0)
    expect(cart.menus[day]).toBeUndefined()
    expect(clearMenu(addTiffin(empty, day, [sabjiRoti]), day)).toEqual(empty)
  })

  it('estimates with standard prices and extra prices', () => {
    let cart = addTiffin(empty, day, [sabjiRoti], 2)
    cart = addTiffin(cart, day, [sabjiRoti, dalRice])
    cart = setExtraQuantity(cart, day, 'jamun', 3)
    const total = estimateTotal(cart.menus[day]!, { half: 60, full: 80 }, () => 15)
    expect(total).toBe(2 * 60 + 80 + 3 * 15)
  })

  it('survives a page reload and ignores damaged storage', () => {
    updateCart((c) => addTiffin(c, day, [sabjiRoti]))
    reloadCartForTests()
    updateCart((c) => c)
    expect(JSON.parse(localStorage.getItem('nt-cart-v2')!).menus[day].tiffins).toHaveLength(1)

    localStorage.setItem(
      'nt-cart-v2',
      JSON.stringify({ menus: { [day]: { tiffins: [{ pairs: [1, 2, 3], quantity: 1 }] } } }),
    )
    reloadCartForTests()
    updateCart((c) => c)
    expect(JSON.parse(localStorage.getItem('nt-cart-v2')!).menus).toEqual({})
  })
})
