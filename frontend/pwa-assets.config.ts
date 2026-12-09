import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

const brandRed = '#A71920'

// Generates favicon.ico, Android icons (192/512 + maskable) and the iOS apple-touch-icon
// from one source image. Swap public/logo.svg when the final logo is approved (ADR 0003).
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: brandRed } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: brandRed } },
  },
  images: ['public/logo.svg'],
})
