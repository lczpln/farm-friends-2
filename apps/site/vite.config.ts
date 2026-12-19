// The constants file itself: Vite loads its config with Node, which cannot import the workspace package's TS.
import { dirname, relative, resolve } from 'node:path'
import { HASHED_ASSETS_DIR } from '../../packages/shared/src/constants/deploy'
import { defineConfig, normalizePath } from 'vite'

/** The site's preview port, beside the game's (4173). */
const SITE_PREVIEW_PORT = 4180

/** The site's pages: the home page and the wiki (served at /wiki/). */
const PAGES = {
  main: resolve(import.meta.dirname, 'index.html'),
  wiki: resolve(import.meta.dirname, 'wiki/index.html'),
}

const favicon = resolve(import.meta.dirname, '../client/public/pwa/hen-192.png')

export default defineConfig({
  plugins: [
    {
      name: 'game-favicon',
      transformIndexHtml: {
        order: 'pre',
        handler(_, { server, filename }) {
          // In dev the icon lives outside the site root. At build time Vite fingerprints the relative asset.
          const href = server ? '/@fs/' + normalizePath(favicon) : normalizePath(relative(dirname(filename), favicon))
          return [{ tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '192x192', href } }]
        },
      },
    },
  ],
  build: { target: 'es2022', assetsInlineLimit: 0, assetsDir: HASHED_ASSETS_DIR, rollupOptions: { input: PAGES } },
  server: { host: true },
  preview: { port: SITE_PREVIEW_PORT },
})
