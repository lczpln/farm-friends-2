// The constants file itself: Vite loads its config with Node, which cannot import the workspace package's TS.
import { dirname, relative, resolve } from 'node:path'
import { HASHED_ASSETS_DIR } from '../../packages/shared/src/constants/deploy'
import { defineConfig, normalizePath } from 'vite'
import { artVersions } from './vite/artVersions'

/** The site's preview port, beside the game's (4173). */
const SITE_PREVIEW_PORT = 4180

/** The site's pages: the home page and the wiki (served at /wiki/). */
const PAGES = {
  main: resolve(import.meta.dirname, 'index.html'),
  wiki: resolve(import.meta.dirname, 'wiki/index.html'),
}

export default defineConfig({
  plugins: [
    artVersions(resolve(import.meta.dirname, 'public/arte')),
    {
      name: 'game-branding',
      transformIndexHtml: {
        order: 'pre',
        handler(html, { server, filename }) {
          // In dev the game art lives outside the site root. At build time Vite fingerprints the relative assets.
          const gameArt = (path: string) => {
            const file = resolve(import.meta.dirname, '../client/public', path)
            return server ? '/@fs/' + normalizePath(file) : normalizePath(relative(dirname(filename), file))
          }
          const href = gameArt('pwa/hen-192.png')
          return {
            html: html
              .replace('%GAME_LOGO%', gameArt('assets/atelier/cenas/pwa-placa.png'))
              .replace('%SUNRISE%', gameArt('assets/atelier/cenas/pwa-amanhecer-largo.png'))
              .replace('%OLD_FARM%', gameArt('assets/atelier/cenas/sitio-abandonado.png')),
            tags: [{ tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '192x192', href } }],
          }
        },
      },
    },
  ],
  build: { target: 'es2022', assetsInlineLimit: 0, assetsDir: HASHED_ASSETS_DIR, rollupOptions: { input: PAGES } },
  server: { host: true },
  preview: { port: SITE_PREVIEW_PORT },
})
