import { expect, test, type Page } from '@playwright/test'
import { openGame, walkTo } from './game'

const CAMERA_SETTLE_MS = 600
const DRAG_STEPS = 8
const WORK_TIMEOUT_MS = 20_000
const MINUTE_MS = 60_000
/** Rabanete grows in 2 minutes of wet time (crop ladder). */
const RABANETE_GROW_MS = 2 * MINUTE_MS
const DOUBLE_TAP_GAP_MS = 120

const api = <T>(page: Page, call: () => T) => page.evaluate(call)
/** Where a bag cell or tab is once the panel stopped rising. */
const settled = async (page: Page, find: (index: number) => { x: number; y: number } | null, index: number) => {
  const handle = await page.waitForFunction(find, index)
  return (await handle.jsonValue())!
}
const tileOnPage = (page: Page, u: number, v: number) =>
  page.evaluate(([tu, tv]) => window.__ff2!.tileToPage(tu!, tv!), [u, v])
const waitForWorkDone = (page: Page) =>
  page.waitForFunction(() => window.__ff2!.pendingWork() === 0, null, { timeout: WORK_TIMEOUT_MS })

async function bubbleOf(page: Page, action: string, seedId?: string) {
  const options = await api(page, () => window.__ff2!.bubbleOptions())
  const index = options.findIndex((o) => o.action === action && (seedId === undefined || o.seedId === seedId))
  if (index < 0) throw new Error(`no bubble for ${action} ${seedId ?? ''}: ${JSON.stringify(options)}`)
  return (await api(page, () => window.__ff2!.bubblesOnPage()))[index]!
}

async function tapTile(page: Page, u: number, v: number) {
  const point = await tileOnPage(page, u, v)
  await page.mouse.click(point.x, point.y)
}

/** Opens a plot's bubbles, then the seed arc, then drags from a seed over the cells. */
async function plantByDrag(page: Page, seedId: string, cells: readonly [number, number][]) {
  await tapTile(page, cells[0]![0], cells[0]![1])
  const plant = await bubbleOf(page, 'plant')
  await page.mouse.click(plant.x, plant.y)
  const seed = await bubbleOf(page, 'plant', seedId)
  await page.mouse.move(seed.x, seed.y)
  await page.mouse.down()
  for (const [u, v] of cells) {
    const point = await tileOnPage(page, u, v)
    await page.mouse.move(point.x, point.y, { steps: DRAG_STEPS })
  }
  const cost = await api(page, () => window.__ff2!.energyTagCost())
  await page.mouse.up()
  return cost
}

test.beforeEach(async ({ page }) => {
  await openGame(page)
  await walkTo(page, 21.5, 21.5)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
})

test('plants from the seed arc with the energy cost over the finger, grows only while wet, harvests on a double tap', async ({
  page,
}) => {
  const before = await api(page, () => window.__ff2!.player())
  const cost = await plantByDrag(page, 'semente-rabanete', [
    [19.5, 18.5],
    [20.5, 18.5],
  ])
  // Planting costs 2 energy a plot; the tag shows what the marked plots will cost.
  expect(cost).toBeGreaterThanOrEqual(4)
  await waitForWorkDone(page)
  expect(await api(page, () => window.__ff2!.tile(19, 18))).toMatchObject({ crop: 'rabanete', ripe: false })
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

test('the farm is saved in this browser and comes back after a reload', async ({ page }) => {
  await plantByDrag(page, 'semente-alface', [[19.5, 19.5]])
  await waitForWorkDone(page)
  await api(page, () => window.__ff2!.save())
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
