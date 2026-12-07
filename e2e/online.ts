import { expect, type Browser, type Page } from '@playwright/test'
import { ONLINE_PREVIEW_PORT } from '../playwright.config'

/** The online game (VITE_ACCOUNT_BACKEND=http) in front of the e2e game server (PGlite). */
const ONLINE_URL = `http://localhost:${ONLINE_PREVIEW_PORT}`
export const CAMERA_SETTLE_MS = 600
/** A starter look the server accepts (shared defaultStarterLook('mulher')). */
const LOOK = {
  body: 'mulher',
  wearing: [{ item: 'cabelo-longo' }, { item: 'camisa' }, { item: 'calca' }, { item: 'botas' }],
}

/** A dev player with a character and a farm, signed in on a page of their own. */
export async function newFarmer(browser: Browser, name: string, farmName: string): Promise<Page> {
  const context = await browser.newContext({ baseURL: ONLINE_URL })
  const page = await context.newPage()
  await page.goto('/')
  const statuses = await page.evaluate(
    async ({ name, farmName, look }) => {
      const send = (path: string, body: unknown, method = 'POST') =>
        fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      return [
        (await send('/api/auth/dev/sign-in', { name })).status,
        (await send('/api/profile/character', { name, look }, 'PUT')).status,
        (await send('/api/farm', { name: farmName })).status,
      ]
    },
    { name, farmName, look: LOOK },
  )
  expect(statuses).toEqual([200, 204, 201])
  return page
}
