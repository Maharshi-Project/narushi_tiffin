import { z } from 'zod'

// Shared Zod fields for admin forms. Inputs hold strings; these check them and the forms convert on submit.
// Messages are i18n keys.

export const requiredText = (max: number) =>
  z.string().trim().min(1, 'validation.required').max(max)

/** Rupees with up to two decimals, above zero. */
export const moneyText = z
  .string()
  .trim()
  .refine((v) => v === '' || (/^\d{1,5}(\.\d{1,2})?$/.test(v) && Number(v) > 0), 'validation.price')

/** Rupees including zero (location charges). */
export const moneyOrZeroText = z
  .string()
  .trim()
  .regex(/^\d{1,4}(\.\d{1,2})?$/, 'validation.price')

/** An optional whole number (limits); empty means "no limit". */
export const optionalWholeNumber = z
  .string()
  .trim()
  .refine((v) => v === '' || (/^\d{1,5}$/.test(v) && Number(v) <= 10000), 'validation.wholeNumber')

export const timeText = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'validation.time')

export const toNumberOrNull = (v: string) => (v.trim() === '' ? null : Number(v))
