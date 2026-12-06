import { defineConfig } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

/** Phaser alone is ~1.4 MB minified (~360 KB gzipped); warn only when the bundle grows past it plus game code. */
const CHUNK_SIZE_WARNING_KB = 1600
/** apps/server's default PORT. */
const GAME_SERVER_PORT = 2567

export default defineConfig({
  // Tiled maps live at the repository root (maps/) and are served under /maps.
  plugins: [viteStaticCopy({ targets: [{ src: '../../maps', dest: '.' }] })],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: CHUNK_SIZE_WARNING_KB },
  // The game server (apps/server, M3) answers /api; with VITE_ACCOUNT_BACKEND=http the client calls it.
  server: { host: true, proxy: { '/api': `http://localhost:${GAME_SERVER_PORT}` } },
})
