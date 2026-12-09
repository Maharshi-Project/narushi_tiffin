import { describe, expect, it } from 'vitest'
import { normaliseMobile } from './mobile'

// Mirrors backend MobileNumberTest so both sides accept exactly the same input.
describe('normaliseMobile', () => {
  it.each([
    '9876543210',
    '98765 43210',
    '+91 98765-43210',
    '+919876543210',
    '919876543210',
    '09876543210',
    ' (+91) 98765 43210 ',
  ])('accepts %j', (input) => {
    expect(normaliseMobile(input)).toBe('+919876543210')
  })

  it.each(['', '12345', '5876543210', '98765432101', '+449876543210', '98765abc10'])(
    'rejects %j',
    (input) => {
      expect(normaliseMobile(input)).toBeNull()
    },
  )
})
