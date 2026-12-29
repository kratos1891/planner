import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/planner/' : '/', // GitHub Pages publica en /planner/
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // La versión nueva entra al reabrir la app, sin recargar mientras se escribe
      registerType: 'prompt',
      injectRegister: 'script-defer',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['**/*-{latin-ext,cyrillic,cyrillic-ext,vietnamese,extra}-wght*'] },
      manifest: {
        name: 'Planner',
        short_name: 'Planner',
        description: 'Tu día y tus rutinas en un solo lugar.',
        lang: 'es',
        display: 'standalone',
        background_color: '#14171f',
        theme_color: '#14171f',
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
}))
