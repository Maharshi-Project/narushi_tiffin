import { z } from 'zod'
import { normaliseMobile } from '@/lib/mobile'

// Messages are i18n keys; forms translate them when rendering.
const required = z.string().trim().min(1, 'validation.required')

export const mobileField = required.refine((v) => normaliseMobile(v) !== null, 'validation.mobile')

export const newPasswordField = z
  .string()
  .min(8, 'validation.passwordLength')
  .max(72, 'validation.passwordLength')

export const addressSchema = z.object({
  label: z.string().trim().max(30).optional(),
  houseNumber: required.max(60),
  buildingOrSociety: required.max(120),
  locality: required.max(120),
  cityArea: required.max(120),
  pincode: z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/, 'validation.pincode'),
})

export const loginSchema = z.object({
  mobile: mobileField,
  password: z.string().min(1, 'validation.required'),
})

export const signupSchema = z.object({
  fullName: required.max(120),
  mobile: mobileField,
  password: newPasswordField,
  address: addressSchema,
})

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'validation.required'),
    newPassword: newPasswordField,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'validation.passwordsDiffer',
    path: ['confirmPassword'],
  })

export type LoginValues = z.infer<typeof loginSchema>
export type SignupValues = z.infer<typeof signupSchema>
export type AddressValues = z.infer<typeof addressSchema>
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>
