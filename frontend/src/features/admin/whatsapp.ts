/** wa.me click-to-chat link with prefilled text (BUSINESS_RULES §12). `mobile` is canonical +91XXXXXXXXXX. */
export function whatsappLink(mobile: string, text?: string): string {
  const number = mobile.replace(/^\+/, '')
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
