import { describe, expect, it } from 'vitest'
import { addDays, businessToday, formatDayLong, formatMoney, formatTime, isSunday } from './format'

describe('format', () => {
  it('shows rupees without needless paise', () => {
    expect(formatMoney(60)).toBe('₹60')
    expect(formatMoney(85.5)).toBe('₹85.50')
  })

  it('reads API dates as calendar days and times in Asia/Kolkata', () => {
    expect(formatDayLong('2026-12-10')).toBe('Thursday, 10 December')
    expect(formatTime('2026-12-10T05:00:00Z')).toMatch(/^10:30\s?am$/i)
  })

  it("knows today's business date even when UTC is still on yesterday", () => {
    expect(businessToday(new Date('2026-12-09T20:00:00Z'))).toBe('2026-12-10')
  })

  it('steps across months and spots Sundays', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(isSunday('2026-12-13')).toBe(true)
    expect(isSunday('2026-12-14')).toBe(false)
  })
})
