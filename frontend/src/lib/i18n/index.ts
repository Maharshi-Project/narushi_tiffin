import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import enCommon from '@/locales/en/common.json'

// English only in MVP. Gujarati is added later as another locale file (PRODUCT_REQUIREMENTS §3.11).
export const defaultNS = 'common'
export const resources = { en: { common: enCommon } } as const

void i18n.use(initReactI18next).init({
  lng: 'en',
  fallbackLng: 'en',
  defaultNS,
  resources,
  interpolation: { escapeValue: false },
})

export default i18n
