import { expect, test, type Browser, type Page, type WebSocketRoute } from '@playwright/test'
import { api, bubbleOf, freezeGame, openGame, plantByDrag, tapTile, waitForWorkDone, walkTo } from './game'

const CAMERA_SETTLE_MS = 600
/** Colyseus reconnects only a room joined at least this long ago (its reconnection.minUptime, 5 s), plus margin. */
const RECONNECT_MIN_UPTIME_MS = 5_500
/** A close code Colyseus reads as a drop worth reconnecting (CloseCode.MAY_TRY_RECONNECT). */
const MAY_TRY_RECONNECT = 4010
const RECONNECT_TIMEOUT_MS = 20_000
const stateIs = (page: Page, state: string) =>
  page.waitForFunction((want) => window.__ff2!.connectionState() === want, state, { timeout: RECONNECT_TIMEOUT_MS })
const ANSWER_TIMEOUT_MS = 5_000
/** A starter look the server accepts (shared defaultStarterLook('mulher')). */
const LOOK = {
  body: 'mulher',
  wearing: [{ item: 'cabelo-longo' }, { item: 'camisa' }, { item: 'calca' }, { item: 'botas' }],
}

/** A dev player with a character and a farm, signed in on a page of their own. */
async function newFarmer(browser: Browser, name: string, farmName: string): Promise<Page> {
  const context = await browser.newContext()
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

/**
 * Passes the page's farm room WebSockets through to the server, and can cut them: `drop` closes the live one as a
 * network drop would, and new connections are refused until `restore`.
 */
async function cuttableRooms(page: Page) {
  let live: WebSocketRoute | undefined
  let blocked = false
  await page.routeWebSocket(/\/rooms\//, (socket) => {
    if (blocked) {
      void socket.close({ code: MAY_TRY_RECONNECT })
      return
    }
    socket.connectToServer()
    live = socket
  })
  return {
    drop: async () => {
      blocked = true
      await live?.close({ code: MAY_TRY_RECONNECT })
    },
    restore: () => {
      blocked = false
    },
  }
}

test('online: a dropped connection comes back on the same seat, without loading the farm again', async ({
  browser,
}) => {
  test.slow()
  const tag = unique('')
  const owner = await newFarmer(browser, `Volta${tag}`, `Sitio Volta ${tag}`)
  const network = await cuttableRooms(owner)
  await owner.clock.install()
  const errors = await openGame(owner)
  // A mark on this scene's debug API: loading the farm again would make a new one.
  await owner.evaluate(() => Object.assign(window.__ff2!, { sameScene: true }))
  await walkTo(owner, 21.5, 21.5)
  await owner.waitForTimeout(RECONNECT_MIN_UPTIME_MS)

  // A cell is marked for planting with the game held still, and the connection drops before the farmer gets
  // there. The farm stays, says so and holds taps; the work under way finishes and waits for the server.
  await tapTile(owner, 19.5, 18.5)
  const plant = await bubbleOf(owner, 'plant')
  await owner.mouse.click(plant.x, plant.y)
  const seed = await bubbleOf(owner, 'plant', 'semente-rabanete')
  await freezeGame(owner)
  await owner.mouse.click(seed.x, seed.y)
  await network.drop()
  await owner.clock.resume()
  await stateIs(owner, 'reconnecting')
  expect(await api(owner, () => window.__ff2!.noticeText())).toMatch(/^Reconectando/)
  await waitForWorkDone(owner)
  expect(await api(owner, () => window.__ff2!.pendingCommands())).toBeGreaterThan(0)
  await tapTile(owner, 21.5, 21.5)
  expect(await api(owner, () => window.__ff2!.bubbleOptions())).toEqual([])

  // Back on the same seat: the server takes the planting and the farm plays again.
  network.restore()
  await stateIs(owner, 'up')
  await owner.waitForFunction(() => window.__ff2!.pendingCommands() === 0, null, { timeout: RECONNECT_TIMEOUT_MS })
  expect(await owner.evaluate(() => (window.__ff2 as { sameScene?: boolean }).sameScene)).toBe(true)
  expect(await api(owner, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'rabanete' })

  // The same farm opened in another tab takes over; the first one says so and stays closed until it plays here.
  const other = await owner.context().newPage()
  const otherErrors = await openGame(other)
  await stateIs(owner, 'replaced')
  expect(await api(other, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'rabanete' })
  await other.waitForTimeout(RECONNECT_MIN_UPTIME_MS)
  expect(await owner.evaluate(() => (window.__ff2 as { sameScene?: boolean }).sameScene)).toBe(true)
  expect(await api(other, () => window.__ff2!.otherFarmers())).toBe(0)

  // "Jogar aqui" takes the farm back: the other tab is the one replaced now.
  const button = (await api(owner, () => window.__ff2!.takeOverButtonOnPage()))!
  await owner.mouse.click(button.x, button.y)
  await stateIs(other, 'replaced')
  await owner.waitForFunction(() => window.__ff2?.connectionState() === 'up')
  // Colyseus logs a dropped socket as an error; nothing else may.
  expect(errors.filter((error) => !error.includes('WebSocket'))).toEqual([])
  expect(otherErrors).toEqual([])
})

test('online: a visitor (dev) sees their own numbers in the HUD, not a blank farm', async ({ browser }) => {
  test.slow()
  const tag = unique('')
  const farmName = `Sitio Casa ${tag}`
  const owner = await newFarmer(browser, `Casa${tag}`, farmName)
  await openGame(owner)
  const visitor = await newFarmer(browser, `Ver${tag}`, `Outro Ver ${tag}`)
  const errors = await openGame(visitor, `debug&visitar=${encodeURIComponent(farmName.toLowerCase())}`)
  const seen = await api(visitor, () => window.__ff2!.player())
  // A new farmer starts with seeds and a full bar; a blank doc held neither.
  expect(seen.inventory.some((stack) => stack.itemId.startsWith('semente-'))).toBe(true)
  expect(seen.energy).toBeGreaterThan(0)
  expect(seen.energy).toBe(seen.maxEnergy)
  expect(errors).toEqual([])
})
