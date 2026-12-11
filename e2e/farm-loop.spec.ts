import { expect, test } from '@playwright/test'
import { ENERGY_COST } from '@ff2/shared'
import {
  api,
  bubbleOf,
  openGame,
  plantByDrag,
  recordAnimations,
  recordedAnimations,
  settled,
  tapTile,
  waitForWorkDone,
  walkTo,
} from './game'

const CAMERA_SETTLE_MS = 600
/** Long enough for a refused tap to have reached the server and come back. */
const REFUSAL_SETTLE_MS = 500

test.beforeEach(async ({ page }) => {
  // A controllable clock (it runs at real speed until paused) lets plantByDrag freeze frames during a drag.
  await page.clock.install()
  await openGame(page)
})

// Growth, harvest, the shipping box at midnight and energy refusals need the server's clock to move: they are
// checked on the server (apps/server farmRoom.test.ts, shared farming tests). No client can move that clock.
/** A ground point beside the field (maps/farm.tmj zone "field": cells u 17-24, v 16-23). */
const OFF_FIELD = { x: 15.5, y: 18.5 }

test('plants from the seed arc with the energy cost over the finger, then waters with the can in hand', async ({
  page,
}) => {
  await walkTo(page, 21.5, 21.5)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const before = await api(page, () => window.__ff2!.player())
  const plots: [number, number][] = [
    [19.5, 18.5],
    [20.5, 18.5],
  ]
  await recordAnimations(page)
  const cost = await plantByDrag(page, 'semente-rabanete', plots, { frozen: true })
  // The tag shows what the marked plots will cost (the drag may cross more plots on its way).
  expect(cost).toBeGreaterThanOrEqual(plots.length * ENERGY_COST.plant)
  await waitForWorkDone(page)
  // Planted on dry soil: the crop waits for water and shows it (a drop over the plant).
  await expect
    .poll(() => api(page, () => window.__ff2!.tile(19, 18)))
    .toMatchObject({ crop: 'rabanete', ripe: false, thirsty: true })
  expect(await api(page, () => window.__ff2!.tile(20, 18))).toMatchObject({ crop: 'rabanete', ripe: false })
  const planted = await api(page, () => window.__ff2!.player())
  expect(planted.energy).toBeLessThan(before.energy)

  // A tap on "water" holds the can: with it in hand a tap in the field marks a cell and opens no bubbles; a tap off
  // the field, where the can can never work, puts it away (Lucas, 2026-12-11) and opens nothing either.
  await tapTile(page, 19.5, 18.5)
  const water = await bubbleOf(page, 'water')
  await page.mouse.click(water.x, water.y)
  expect(await api(page, () => window.__ff2!.toolInHand())).toBe('water')
  await tapTile(page, 20.5, 18.5)
  expect(await api(page, () => window.__ff2!.bubblesOnPage())).toEqual([])
  await tapTile(page, OFF_FIELD.x, OFF_FIELD.y)
  expect(await api(page, () => window.__ff2!.toolInHand())).toBeNull()
  expect(await api(page, () => window.__ff2!.bubblesOnPage())).toEqual([])
  await waitForWorkDone(page)
  expect(await api(page, () => window.__ff2!.player())).toMatchObject({ canCharges: 8 })
  await expect.poll(() => api(page, () => window.__ff2!.tile(19, 18))).toMatchObject({ wet: true, thirsty: false })
  expect(await api(page, () => window.__ff2!.tile(20, 18))).toMatchObject({ wet: true })
  expect(await api(page, () => window.__ff2!.soil(21, 18).wet)).toBe(false)
  // Work reads as work (critique 01): the farmer played each work cycle, then went back to standing.
  const played = await recordedAnimations(page)
  expect(played.some((key) => key.startsWith('plantar-'))).toBe(true)
  expect(played.some((key) => key.startsWith('regar-'))).toBe(true)
  await expect.poll(() => api(page, () => window.__ff2!.animation())).toMatch(/^idle-/)
})

test('the shipping box opens its panel; the seed tab refuses a farmer without money', async ({ page }) => {
  // Straight from the spawn: a walk to the field first would double the test's walking on a slow runner.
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
