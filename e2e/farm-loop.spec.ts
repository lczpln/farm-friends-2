import { expect, test } from '@playwright/test'
import { ENERGY_COST } from '@ff2/shared'
import { api, bubbleOf, openGame, plantByDrag, settled, tapTile, tileOnPage, waitForWorkDone, walkTo } from './game'

const CAMERA_SETTLE_MS = 600
const MINUTE_MS = 60_000
/** Rabanete grows in 2 minutes of wet time (crop ladder). */
const RABANETE_GROW_MS = 2 * MINUTE_MS
const DOUBLE_TAP_GAP_MS = 120

test.beforeEach(async ({ page }) => {
  // A controllable clock (it runs at real speed until paused) lets plantByDrag freeze frames during a drag.
  await page.clock.install()
  await openGame(page)
  await walkTo(page, 21.5, 21.5)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
})

test('plants from the seed arc with the energy cost over the finger, grows only while wet, harvests on a double tap', async ({
  page,
}) => {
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

  // Dry soil: an hour later the crop has not grown.
  await api(page, () => window.__ff2!.advanceTime(60 * 60_000))
  expect(await api(page, () => window.__ff2!.tile(19, 18))).toMatchObject({ ripe: false, wet: false })

  // Water it, then it ripens in its grow time.
  await tapTile(page, 19.5, 18.5)
  const water = await bubbleOf(page, 'water')
  await page.mouse.click(water.x, water.y)
  const done = (await api(page, () => window.__ff2!.doneButtonOnPage()))!
  await page.mouse.click(done.x, done.y)
  await waitForWorkDone(page)
  expect(await api(page, () => window.__ff2!.player())).toMatchObject({ canCharges: 9 })
  await page.evaluate((ms) => window.__ff2!.advanceTime(ms), RABANETE_GROW_MS)
  expect(await api(page, () => window.__ff2!.tile(19, 18))).toMatchObject({ ripe: true, wet: true })

  const ripe = await tileOnPage(page, 19.5, 18.5)
  await page.mouse.click(ripe.x, ripe.y)
  await page.waitForTimeout(DOUBLE_TAP_GAP_MS)
  await page.mouse.click(ripe.x, ripe.y)
  await waitForWorkDone(page)
  expect(await api(page, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: null, tilled: true })
  const after = await api(page, () => window.__ff2!.player())
  expect(after.xp).toBeGreaterThan(0)
  expect(after.inventory.some((s) => s.itemId === 'rabanete' && s.qty === 3)).toBe(true)

  // The bag shows the harvest.
  const bag = await api(page, () => window.__ff2!.bagButtonOnPage())
  await page.mouse.click(bag.x, bag.y)
  expect(await api(page, () => window.__ff2!.bagStacks())).toContainEqual(
    expect.objectContaining({ itemId: 'rabanete' }),
  )
})

test('marks no more work than the energy bar pays for', async ({ page }) => {
  await api(page, () => window.__ff2!.setEnergy(3))
  await plantByDrag(page, 'semente-rabanete', [
    [18.5, 18.5],
    [19.5, 18.5],
    [20.5, 18.5],
  ])
  await waitForWorkDone(page)
  const planted = await page.evaluate(() => [18, 19, 20].filter((u) => window.__ff2!.tile(u, 18)?.crop === 'rabanete'))
  expect(planted).toHaveLength(1)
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

const DAY_MS = 24 * 60 * MINUTE_MS

test('the shipping box takes harvests and pays them at midnight; the seed tab buys seeds', async ({ page }) => {
  await api(page, () => window.__ff2!.giveItem('rabanete', 3))
  await walkTo(page, 16.5, 12.5)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  // A point on the box's sprite, a little above its foot.
  await tapTile(page, 15.4, 11)
  const ship = await bubbleOf(page, 'ship')
  await page.mouse.click(ship.x, ship.y)
  await page.waitForFunction(() => window.__ff2!.bagTab() === 0)
  expect(await api(page, () => window.__ff2!.bagStacks())).toEqual([
    { itemId: 'rabanete', quality: 0, qty: 3, label: '3' },
  ])
  const cell = await settled(page, (i) => window.__ff2!.bagCellOnPage(i), 0)
  await page.mouse.click(cell.x, cell.y)
  // Phaser handles input on its next step.
  await page.waitForFunction(() => window.__ff2!.player().shipping.length > 0)
  const shipped = await api(page, () => window.__ff2!.player())
  expect(shipped.shipping).toEqual([{ itemId: 'rabanete', quality: 0, qty: 3 }])
  expect(shipped.inventory.some((s) => s.itemId === 'rabanete')).toBe(false)

  // The next midnight someone collects and pays.
  await page.evaluate((ms) => window.__ff2!.advanceTime(ms), DAY_MS)
  const paid = await api(page, () => window.__ff2!.player())
  expect(paid.shipping).toEqual([])
  expect(paid.reis).toBeGreaterThan(shipped.reis)
  expect(await api(page, () => window.__ff2!.noticeText())).toBe(`Danilo passou: +${paid.reis - shipped.reis}`)

  // Seed tab: a tap buys one seed for its price.
  // The Bolsa button closes the box's panel, then opens the bag's.
  const bagButton = await api(page, () => window.__ff2!.bagButtonOnPage())
  await page.mouse.click(bagButton.x, bagButton.y)
  await page.mouse.click(bagButton.x, bagButton.y)
  const tabs = await settled(page, (i) => window.__ff2!.bagTabOnPage(i), 1)
  await page.mouse.click(tabs.x, tabs.y)
  await page.waitForFunction(() => window.__ff2!.bagTab() === 1)
  const seedCell = await settled(page, (i) => window.__ff2!.bagCellOnPage(i), 0)
  const before = paid.inventory.find((s) => s.itemId === 'semente-rabanete')?.qty ?? 0
  await page.mouse.click(seedCell.x, seedCell.y)
  await page.waitForFunction((reis) => window.__ff2!.player().reis < reis, paid.reis)
  const bought = await api(page, () => window.__ff2!.player())
  expect(bought.inventory.find((s) => s.itemId === 'semente-rabanete')?.qty).toBe(before + 1)
  expect(bought.reis).toBeLessThan(paid.reis)
})
