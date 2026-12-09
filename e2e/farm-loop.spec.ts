import { expect, test } from '@playwright/test'
import { ENERGY_COST } from '@ff2/shared'
import { api, bubbleOf, openGame, plantByDrag, settled, tapTile, waitForWorkDone, walkTo } from './game'

const CAMERA_SETTLE_MS = 600
/** Long enough for a refused tap to have reached the server and come back. */
const REFUSAL_SETTLE_MS = 500

test.beforeEach(async ({ page }) => {
  // A controllable clock (it runs at real speed until paused) lets plantByDrag freeze frames during a drag.
  await page.clock.install()
  await openGame(page)
  await walkTo(page, 21.5, 21.5)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
})

// Growth, harvest, the shipping box at midnight and energy refusals need the server's clock to move: they are
// checked on the server (apps/server farmRoom.test.ts, shared farming tests). No client can move that clock.
test('plants from the seed arc with the energy cost over the finger, then waters with the can', async ({ page }) => {
  const before = await api(page, () => window.__ff2!.player())
  const plots: [number, number][] = [
    [19.5, 18.5],
    [20.5, 18.5],
  ]
  const cost = await plantByDrag(page, 'semente-rabanete', plots, { frozen: true })
  // The tag shows what the marked plots will cost (the drag may cross more plots on its way).
  expect(cost).toBeGreaterThanOrEqual(plots.length * ENERGY_COST.plant)
  await waitForWorkDone(page)
  expect(await api(page, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'rabanete', ripe: false })
  expect(await api(page, () => window.__ff2!.tile(20, 18))).toMatchObject({ crop: 'rabanete', ripe: false })
  const planted = await api(page, () => window.__ff2!.player())
  expect(planted.energy).toBeLessThan(before.energy)

  // Water it with the can.
  await tapTile(page, 19.5, 18.5)
  const water = await bubbleOf(page, 'water')
  await page.mouse.click(water.x, water.y)
  const done = (await api(page, () => window.__ff2!.doneButtonOnPage()))!
  await page.mouse.click(done.x, done.y)
  await waitForWorkDone(page)
  expect(await api(page, () => window.__ff2!.player())).toMatchObject({ canCharges: 9 })
  expect(await api(page, () => window.__ff2!.tile(19, 18))).toMatchObject({ wet: true })
})

test('the server keeps the farm: it comes back after a reload', async ({ page }) => {
  await plantByDrag(page, 'semente-alface', [[19.5, 19.5]])
  await waitForWorkDone(page)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  await page.reload()
  await page.waitForFunction(() => window.__ff2?.ready === true)
  expect(await api(page, () => window.__ff2!.tile(19, 19))).toMatchObject({ crop: 'alface' })
  expect(await api(page, () => window.__ff2!.soil(19, 19).terrain)).toBe('terra-arada')
})

test('the shipping box opens its panel; the seed tab refuses a farmer without money', async ({ page }) => {
  await walkTo(page, 16.5, 12.5)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  // A point on the box's sprite, a little above its foot.
  await tapTile(page, 15.4, 11)
  const ship = await bubbleOf(page, 'ship')
  await page.mouse.click(ship.x, ship.y)
  await page.waitForFunction(() => window.__ff2!.bagTab() === 0)

  // The Bolsa button closes the box's panel, then opens the bag's.
  const start = await api(page, () => window.__ff2!.player())
  const bagButton = await api(page, () => window.__ff2!.bagButtonOnPage())
  await page.mouse.click(bagButton.x, bagButton.y)
  await page.mouse.click(bagButton.x, bagButton.y)
  const tabs = await settled(page, (i) => window.__ff2!.bagTabOnPage(i), 1)
  await page.mouse.click(tabs.x, tabs.y)
  await page.waitForFunction(() => window.__ff2!.bagTab() === 1)
  const seedCell = await settled(page, (i) => window.__ff2!.bagCellOnPage(i), 0)
  // A new farmer has no money yet (START_REIS): the tap is refused and nothing changes, here or on the server.
  expect(start.reis).toBe(0)
  const before = start.inventory.find((s) => s.itemId === 'semente-rabanete')?.qty ?? 0
  await page.mouse.click(seedCell.x, seedCell.y)
  await page.waitForTimeout(REFUSAL_SETTLE_MS)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  const after = await api(page, () => window.__ff2!.player())
  expect(after.reis).toBe(0)
  expect(after.inventory.find((s) => s.itemId === 'semente-rabanete')?.qty ?? 0).toBe(before)
})
