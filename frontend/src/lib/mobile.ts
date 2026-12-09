/**
 * Indian mobile numbers in canonical +91XXXXXXXXXX form, or null if invalid. Same rules as the backend's
 * MobileNumber so the form never accepts something the API rejects.
 */
export function normaliseMobile(input: string): string | null {
  const stripped = input.trim()
  if (!/^[0-9+()\-\s]+$/.test(stripped)) return null
  let digits = stripped.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null
}

/** "+919876543210" → "98765 43210" for display. */
export function formatMobile(canonical: string): string {
  const digits = canonical.replace(/^\+91/, '')
  return `${digits.slice(0, 5)} ${digits.slice(5)}`
}
