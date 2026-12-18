// The constants file itself: Vite loads its config with Node, which cannot import the workspace package's TS.
import { resolve } from 'node:path'
import { HASHED_ASSETS_DIR } from '../../packages/shared/src/constants/deploy'
import { defineConfig } from 'vite'

/** The site's preview port, beside the game's (4173). */
const SITE_PREVIEW_PORT = 4180

/** The site's pages: the home page and the wiki (served at /wiki/). */
const PAGES = {
  main: resolve(import.meta.dirname, 'index.html'),
  wiki: resolve(import.meta.dirname, 'wiki/index.html'),
}

export default defineConfig({
  build: { target: 'es2022', assetsInlineLimit: 0, assetsDir: HASHED_ASSETS_DIR, rollupOptions: { input: PAGES } },
  server: { host: true },
  preview: { port: SITE_PREVIEW_PORT },
})
