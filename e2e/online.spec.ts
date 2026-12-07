import { expect, test, type Browser, type Page } from '@playwright/test'
import { ONLINE_PREVIEW_PORT } from '../playwright.config'
import { api, bubbleOf, openGame, plantByDrag, tapTile, waitForWorkDone, walkTo } from './game'

/** The online game (VITE_ACCOUNT_BACKEND=http) in front of the e2e game server (PGlite). */
const ONLINE_URL = `http://localhost:${ONLINE_PREVIEW_PORT}`
const CAMERA_SETTLE_MS = 600
const ANSWER_TIMEOUT_MS = 5_000
/** A starter look the server accepts (shared defaultStarterLook('mulher')). */
const LOOK = {
  body: 'mulher',
  wearing: [{ item: 'cabelo-longo' }, { item: 'camisa' }, { item: 'calca' }, { item: 'botas' }],
}

/** A dev player with a character and a farm, signed in on a page of their own. */
async function newFarmer(browser: Browser, name: string, farmName: string): Promise<Page> {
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

const unique = (testName: string) => `${testName}${Math.random().toString(36).slice(2, 6)}`
const answered = (page: Page) =>
  page.waitForFunction(() => window.__ff2!.pendingCommands() === 0, null, { timeout: ANSWER_TIMEOUT_MS })

test('online: the server keeps the farm, and a visitor (dev) and the owner see each other walk', async ({
  browser,
}) => {
  // Three full game loads (owner, owner reload, visitor) in one test: slow CI runners pass 30 s.
  test.slow()
  const tag = unique('')
  const farmName = `Sitio ${tag}`
  const owner = await newFarmer(browser, `Dona${tag}`, farmName)
  const ownerErrors = await openGame(owner)

  // Planting runs at once on the prediction; the server's answers leave it as it was.
  await walkTo(owner, 21.5, 21.5)
  await owner.waitForTimeout(CAMERA_SETTLE_MS)
  const before = await api(owner, () => window.__ff2!.player())
  await plantByDrag(owner, 'semente-rabanete', [[19.5, 18.5]])
  await waitForWorkDone(owner)
  await answered(owner)
  expect(await api(owner, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'rabanete' })
  const after = await api(owner, () => window.__ff2!.player())
  expect(after.energy).toBeLessThan(before.energy)

  // The farm comes back from the server after a reload: nothing is kept in the browser.
  await owner.reload()
  await owner.waitForFunction(() => window.__ff2?.ready === true)
  expect(await api(owner, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'rabanete' })

  // A visitor (dev builds only) joins the same farm room by its name.
  const visitor = await newFarmer(browser, `Visita${tag}`, `Outro ${tag}`)
  const visitorErrors = await openGame(visitor, `debug&visitar=${encodeURIComponent(farmName.toLowerCase())}`)
  await owner.waitForFunction(() => window.__ff2!.otherFarmers() === 1)
  await visitor.waitForFunction(() => window.__ff2!.otherFarmers() === 1)

  // The visitor's own steps reach the owner's screen through the room.
  await walkTo(visitor, 20.5, 21.5)
  await owner.waitForFunction(() => window.__ff2!.otherFarmers() === 1)

  // A visitor only walks: a plot offers nothing but walking.
  await visitor.waitForTimeout(CAMERA_SETTLE_MS)
  await tapTile(visitor, 19.5, 19.5)
  const options = await api(visitor, () => window.__ff2!.bubbleOptions())
  expect(options.map((option) => option.action)).toEqual(['walk'])
  await expect(bubbleOf(visitor, 'till')).rejects.toThrow()

  await visitor.close()
  await owner.waitForFunction(() => window.__ff2!.otherFarmers() === 0)
  expect(ownerErrors).toEqual([])
  expect(visitorErrors).toEqual([])
})
