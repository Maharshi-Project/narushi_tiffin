import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Icons and their <head> links are generated from public/logo.svg (see pwa-assets.config.ts).
      pwaAssets: { config: true, overrideManifestIcons: true },
      manifest: {
        id: '/',
        name: 'Narushi Tiffin Service',
        short_name: 'Narushi Tiffin',
        description: 'Daily lunch tiffins — browse the menu and order.',
        lang: 'en',
        theme_color: '#A71920',
        background_color: '#F6E8CF',
        display: 'standalone',
        start_url: '/',
        scope: '/',
      },
      workbox: {
        // App shell and static assets only; API responses (private data) are never cached.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // Same-origin API (ADR 0008): the browser only ever calls /api on the app's own address.
  server: {
    proxy: { '/api': { target: process.env.API_PROXY_TARGET ?? 'http://localhost:8080' } },
  },
  preview: {
    proxy: { '/api': { target: process.env.API_PROXY_TARGET ?? 'http://localhost:8080' } },
  },
})
