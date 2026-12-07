import { defineConfig, devices } from '@playwright/test'

const PREVIEW_PORT = 4173
/** The landing site (apps/site) is previewed beside the game; e2e/site.spec.ts opens it by this address. */
export const SITE_PREVIEW_PORT = 4180
/** The online game (VITE_ACCOUNT_BACKEND=http) and its game server on PGlite; e2e/online.spec.ts opens it. */
export const ONLINE_PREVIEW_PORT = 4190
const E2E_GAME_SERVER_PORT = 2610
const ONLINE_ORIGIN = `http://localhost:${ONLINE_PREVIEW_PORT}`

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  timeout: 30_000,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PREVIEW_PORT}`, trace: 'off' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: `pnpm build && pnpm preview --port ${PREVIEW_PORT} --strictPort`,
      port: PREVIEW_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `pnpm site:build && pnpm site:preview --port ${SITE_PREVIEW_PORT} --strictPort`,
      port: SITE_PREVIEW_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'pnpm e2e:server',
      port: E2E_GAME_SERVER_PORT,
      env: {
        PORT: String(E2E_GAME_SERVER_PORT),
        CLIENT_ORIGIN: ONLINE_ORIGIN,
        BETTER_AUTH_URL: ONLINE_ORIGIN,
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command:
        'pnpm --filter @ff2/client exec vite build --outDir dist-online && ' +
        `pnpm --filter @ff2/client exec vite preview --outDir dist-online --port ${ONLINE_PREVIEW_PORT} --strictPort --bypass-lock`,
      port: ONLINE_PREVIEW_PORT,
      env: { VITE_ACCOUNT_BACKEND: 'http', VITE_DEV_LOGIN: '1', GAME_SERVER_PORT: String(E2E_GAME_SERVER_PORT) },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})
