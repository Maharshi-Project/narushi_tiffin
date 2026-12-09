import { afterEach, describe, expect, it, vi } from 'vitest'
import { newUuid } from './uuid'

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('newUuid', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('makes a version 4 UUID', () => {
    expect(newUuid()).toMatch(V4)
  })

  // Plain-HTTP pages on a LAN address (a phone testing the dev server) and Safari before 15.4
  // have crypto.getRandomValues but no crypto.randomUUID.
  it('works where crypto.randomUUID is missing', () => {
    const { getRandomValues } = crypto
    vi.stubGlobal('crypto', { getRandomValues: getRandomValues.bind(crypto) })
    const a = newUuid()
    const b = newUuid()
    expect(a).toMatch(V4)
    expect(b).toMatch(V4)
    expect(a).not.toBe(b)
  })
})
