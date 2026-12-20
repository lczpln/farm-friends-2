// The constants file itself: Vite loads its config with Node, which cannot import the workspace package's TS.
import { GAME_PATH, HASHED_ASSETS_DIR } from '../../packages/shared/src/constants/deploy'
import { fileURLToPath } from 'node:url'
import { rmSync } from 'node:fs'
import { deployImages } from './vite/deployImages'
import { defineConfig } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import { assetVersions, collectAssetVersions } from './vite/assetVersions'
import { entryNoticePlugin } from './vite/entryNotice'

/** Phaser alone is ~1.4 MB minified (~360 KB gzipped); warn only when the bundle grows past it plus game code. */
const CHUNK_SIZE_WARNING_KB = 1600
/** apps/server's default PORT; the e2e checks point the proxy at their own server with GAME_SERVER_PORT. */
const GAME_SERVER_PORT = process.env.GAME_SERVER_PORT ?? '2567'

/**
 * The game server (apps/server) answers /api and the farm rooms' WebSockets (/rooms); the client always calls it on
 * its own origin, through this proxy (dev and preview). There is no play without it.
 */
const GAME_SERVER_PROXY = {
  '/api': `http://localhost:${GAME_SERVER_PORT}`,
  '/rooms': { target: `ws://localhost:${GAME_SERVER_PORT}`, ws: true },
}

/** What the game loads besides its bundle: the public folder at the base, the Tiled maps under maps/. */
const PUBLIC = fileURLToPath(new URL('public', import.meta.url))
const MAPS = fileURLToPath(new URL('../../maps', import.meta.url))

/** `vite build --mode deploy` builds the game for apps/server, at GAME_PATH, with the http account backend. */
const DEPLOY_MODE = 'deploy'

export default defineConfig(async ({ mode, command }) => {
  const deploy = command === 'build' && mode === DEPLOY_MODE
  const publicDir = deploy
    ? await deployImages(PUBLIC, fileURLToPath(new URL('node_modules/.cache/webp', import.meta.url)))
    : PUBLIC
  const dirs = [
    { dir: publicDir, urlPrefix: '' },
    { dir: MAPS, urlPrefix: 'maps/' },
  ]
  const versions = command === 'build' ? collectAssetVersions(dirs) : undefined
  return {
    publicDir,
    base: mode === DEPLOY_MODE ? GAME_PATH : '/',
    // Tiled maps live at the repository root (maps/) and are served under /maps.
    // Every loaded file carries its content hash in the url (vite/assetVersions.ts).
    plugins: [
      viteStaticCopy({ targets: [{ src: '../../maps', dest: '.' }] }),
      assetVersions(dirs, versions),
      deploy && {
        name: 'ff2-clean-staged-images',
        closeBundle: () => rmSync(publicDir, { recursive: true, force: true }),
      },
      entryNoticePlugin(PUBLIC, versions, deploy),
    ],
    // Asset paths in the game are relative, so they follow the base.
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
      assetsDir: HASHED_ASSETS_DIR,
      chunkSizeWarningLimit: CHUNK_SIZE_WARNING_KB,
    },
    server: { host: true, proxy: GAME_SERVER_PROXY },
    preview: { proxy: GAME_SERVER_PROXY },
  }
})
