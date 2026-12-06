import { defineConfig, devices } from '@playwright/test'

const PREVIEW_PORT = 4173
/** The landing site (apps/site) is previewed beside the game; e2e/site.spec.ts opens it by this address. */
export const SITE_PREVIEW_PORT = 4180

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
  ],
})
