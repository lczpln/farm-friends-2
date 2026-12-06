import { defineConfig } from 'vite'

/** The site's preview port, beside the game's (4173). */
const SITE_PREVIEW_PORT = 4180

export default defineConfig({
  build: { target: 'es2022', assetsInlineLimit: 0 },
  server: { host: true },
  preview: { port: SITE_PREVIEW_PORT },
})
