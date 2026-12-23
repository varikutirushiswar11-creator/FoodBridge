import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/FoodBridge/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'FoodBridge — Food Surplus Redistribution',
        short_name: 'FoodBridge',
        description: 'AI-Powered Food Surplus Redistribution Platform connecting Donors, NGOs, and Volunteers.',
        theme_color: '#075C27',
        background_color: '#F7FAF8',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/FoodBridge/',
        start_url: '/FoodBridge/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/FoodBridge/index.html',
      },
    }),
  ],
})
