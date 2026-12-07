import { defineConfig } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

/** Phaser alone is ~1.4 MB minified (~360 KB gzipped); warn only when the bundle grows past it plus game code. */
const CHUNK_SIZE_WARNING_KB = 1600
/** apps/server's default PORT; the e2e checks point the proxy at their own server with GAME_SERVER_PORT. */
const GAME_SERVER_PORT = process.env.GAME_SERVER_PORT ?? '2567'

/**
 * The game server (apps/server, M3) answers /api and the farm rooms' WebSockets (/rooms); with
 * VITE_ACCOUNT_BACKEND=http the client calls it on its own origin, through this proxy (dev and preview).
 */
const GAME_SERVER_PROXY = {
  '/api': `http://localhost:${GAME_SERVER_PORT}`,
  '/rooms': { target: `ws://localhost:${GAME_SERVER_PORT}`, ws: true },
}

export default defineConfig({
  // Tiled maps live at the repository root (maps/) and are served under /maps.
  plugins: [viteStaticCopy({ targets: [{ src: '../../maps', dest: '.' }] })],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: CHUNK_SIZE_WARNING_KB },
  server: { host: true, proxy: GAME_SERVER_PROXY },
  preview: { proxy: GAME_SERVER_PROXY },
})
