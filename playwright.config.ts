import { defineConfig, devices } from '@playwright/test'

/**
 * The game is online only (Lucas, 2026-12-07): every check plays a dev-login build of the client in front of the
 * real game server on an in-memory PGlite (`pnpm e2e:server`).
 */
const PREVIEW_PORT = 4173
/** The landing site (apps/site) is previewed beside the game; e2e/site.spec.ts opens it by this address. */
export const SITE_PREVIEW_PORT = 4180
const E2E_GAME_SERVER_PORT = 2610
/** Far past the slowest check on CI's 2 cores (the village trip has its own, longer). */
const TEST_HANG_GUARD_MS = 120_000
const DEV_HOOKS_SPEC = /dev-hooks\.spec\.ts$/
/** A made-up microphone that beeps and is always allowed, for the voice chat (#647). */
const FAKE_MIC_ARGS = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
const GAME_ORIGIN = `http://localhost:${PREVIEW_PORT}`

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  // The only clock in the checks: a guard against a hang. Every wait inside waits for the game's state (a walk is
  // judged by its progress, the camera by frames), so a slow runner makes a test longer, never red.
  timeout: TEST_HANG_GUARD_MS,
  expect: { timeout: TEST_HANG_GUARD_MS },
  // The two-core CI runner already renders multiple WebGL games in a single multiplayer test.
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: GAME_ORIGIN, trace: 'off' },
  projects: [
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
        launchOptions: { args: FAKE_MIC_ARGS },
      },
      testIgnore: DEV_HOOKS_SPEC,
    },
    // page.mouse sends the same events on a phone, so most checks would only repeat themselves on a smaller screen:
    // the phone runs the tests tagged @phone (PHONE_TAG in e2e/game.ts), the ones about touch and the upright layout.
    // Keep DPR at 1 in headless SwiftShader so HiDPI supersampling does not quadruple software fill-rate in CI.
    { name: 'phone', use: { ...devices['Pixel 7'], deviceScaleFactor: 1 }, grep: /@phone/ },
    // The dev hooks move the whole server's clock, so they run alone, once the others are done.
    {
      name: 'dev-hooks',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
      testMatch: DEV_HOOKS_SPEC,
      dependencies: ['desktop', 'phone'],
    },
  ],
  webServer: [
    {
      command: 'pnpm e2e:server',
      port: E2E_GAME_SERVER_PORT,
      env: {
        PORT: String(E2E_GAME_SERVER_PORT),
        FF2_PLAYWRIGHT: '1',
        CLIENT_ORIGIN: GAME_ORIGIN,
        BETTER_AUTH_URL: GAME_ORIGIN,
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // Its own outDir: `pnpm build` (dist/) stays the production build, without the dev login.
      command:
        'pnpm --filter @ff2/client exec vite build --outDir dist-online && ' +
        `pnpm --filter @ff2/client exec vite preview --outDir dist-online --port ${PREVIEW_PORT} --strictPort`,
      port: PREVIEW_PORT,
      env: {
        VITE_DEV_LOGIN: '1',
        VITE_E2E: '1',
        VITE_WIKI_URL: `http://localhost:${SITE_PREVIEW_PORT}/wiki/`,
        GAME_SERVER_PORT: String(E2E_GAME_SERVER_PORT),
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `pnpm site:build && pnpm site:preview --port ${SITE_PREVIEW_PORT} --strictPort`,
      port: SITE_PREVIEW_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})
