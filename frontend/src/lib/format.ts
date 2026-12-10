/** Dates, times and money for display, always in the business timezone (BUSINESS_RULES §1). */

export const BUSINESS_TIME_ZONE = 'Asia/Kolkata'

const wholeRupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
const withPaise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
})

/** ₹60, ₹85.50 — whole rupees without paise. */
export function formatMoney(amount: number): string {
  return Number.isInteger(amount) ? wholeRupees.format(amount) : withPaise.format(amount)
}

/** A calendar day as `yyyy-MM-dd` (what the API uses) read as a local date, not shifted by time zones. */
function parseDay(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, d!))
}

const longDay = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const shortDay = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

/** "Thursday, 10 December" */
export const formatDayLong = (isoDate: string) => longDay.format(parseDay(isoDate))
/** "Thu, 10 Dec" */
export const formatDayShort = (isoDate: string) => shortDay.format(parseDay(isoDate))

const dayWithYear = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
/** "Thu, 10 Dec 2026" */
export const formatDayWithYear = (isoDate: string) => dayWithYear.format(parseDay(isoDate))

const time = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: BUSINESS_TIME_ZONE,
})

/** "10:30 am" for an instant from the API. */
export const formatTime = (instant: string) => time.format(new Date(instant))

const isoDay = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: BUSINESS_TIME_ZONE,
})

/** Today's date in the business timezone as `yyyy-MM-dd`. The server stays the authority for deadlines. */
export const businessToday = (now: Date = new Date()) => isoDay.format(now)

export function addDays(isoDate: string, days: number): string {
  const date = parseDay(isoDate)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export const isSunday = (isoDate: string) => parseDay(isoDate).getUTCDay() === 0
