import { expect, type Page } from '@playwright/test'
import { openGame, walkTo } from './game'
import { CAMERA_SETTLE_MS, test } from './online'

/** The farm gate (maps/farm.tmj door "porteira") and the village gate (maps/vila.tmj, inside its forest border). */
const FARM_GATE = { near: [12, 33], door: [12, 35.5] } as const
const VILLAGE_GATE = { near: [39, 40], door: [39, 42.5] } as const
/** Loading the other map's scene and joining its room: slow CI runners need well over 15 s. */
const TRAVEL_TIMEOUT_MS = 30_000
const VILLAGE_TEST_TIMEOUT_MS = 240_000
/** How long a point must stay put on the page to count as settled (the camera glides per frame, slower on CI). */
const SETTLE_POLL_MS = 150
/** A walk across the farm to its gate: slow CI runners with two games open take well over 15 s. */
const WALK_TIMEOUT_MS = 40_000

const sceneIs = (page: Page, key: string) =>
  page.waitForFunction((wanted) => window.__ff2world?.scene() === wanted, key, { timeout: TRAVEL_TIMEOUT_MS })

/** A point on the page once it stops moving (the camera's glide and the bubbles' pop are done). */
async function settled(page: Page, read: () => Promise<{ x: number; y: number }>) {
  let last = await read()
  for (;;) {
    await page.waitForTimeout(SETTLE_POLL_MS)
    const now = await read()
    if (now.x === last.x && now.y === last.y) return now
    last = now
  }
}

/** Walks beside a gate (on whichever map plays), taps its door and chooses "Ir". */
async function goThroughGate(page: Page, near: readonly number[], door: readonly number[]): Promise<void> {
  await page.evaluate(([u, v]) => window.__ff2world!.walkTo(u!, v!), [near[0]!, near[1]!])
  await page.waitForFunction(() => !window.__ff2world!.isWalking(), null, { timeout: WALK_TIMEOUT_MS })
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const at = await settled(page, () =>
    page.evaluate(([u, v]) => window.__ff2world!.tileToPage(u!, v!), [door[0]!, door[1]!]),
  )
  await page.mouse.click(at.x, at.y)
  const actions = await page.evaluate(() => window.__ff2world!.bubbleActions())
  expect(actions).toEqual(['walk', 'travel'])
  const bubble = await settled(page, () => page.evaluate(() => window.__ff2world!.bubblesOnPage()[1]!))
  await page.mouse.click(bubble.x, bubble.y)
}

test('online: the farm gate leads to one shared village, the game reopens there, and the gate leads home', async ({
  newFarmer,
}) => {
  // Three trips, a reload and four walks: about 30 s locally, and CI runners are about 4.5x slower (the whole suite
  // takes 3 min locally, 14 min on CI), past test.slow()'s 90 s.
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = Math.random().toString(36).slice(2, 6)
  const lu = await newFarmer(`Lu${tag}`, `Sitio Lu ${tag}`)
  const bia = await newFarmer(`Bia${tag}`, `Sitio Bia ${tag}`)
  const luErrors = await openGame(lu)
  const biaErrors = await openGame(bia)

  await walkTo(lu, FARM_GATE.near[0], FARM_GATE.near[1])
  const hensBefore = await lu.evaluate(() => window.__ff2entry!.hensShown())
  await goThroughGate(lu, FARM_GATE.near, FARM_GATE.door)
  await sceneIs(lu, 'village')
  // The village loads behind the loading hen on her straw bar, who leaves once it is in.
  expect(await lu.evaluate(() => window.__ff2entry!.hensShown())).toBeGreaterThan(hensBefore)
  await expect.poll(() => lu.evaluate(() => window.__ff2entry!.hen()), { timeout: TRAVEL_TIMEOUT_MS }).toBeNull()
  await goThroughGate(bia, FARM_GATE.near, FARM_GATE.door)
  await sceneIs(bia, 'village')

  // Both in the same copy of the village, each seeing the other (other checks may be walking there too).
  const sees = (page: Page, name: string, present = true) =>
    page.waitForFunction(
      ([wanted, there]) => window.__ff2world!.otherPlayers().includes(wanted!) === there,
      [name, present] as const,
      { timeout: TRAVEL_TIMEOUT_MS },
    )
  await sees(lu, `Bia${tag}`)
  await sees(bia, `Lu${tag}`)

  // The server remembers the village: a reload opens it again.
  await lu.reload()
  await sceneIs(lu, 'village')

  // Home through the village gate, beside the farm gate.
  await goThroughGate(lu, VILLAGE_GATE.near, VILLAGE_GATE.door)
  await sceneIs(lu, 'farm')
  await lu.waitForFunction(() => window.__ff2?.ready === true)
  const home = await lu.evaluate(() => window.__ff2world!.position())
  expect(Math.hypot(home.u - FARM_GATE.near[0], home.v - FARM_GATE.near[1])).toBeLessThan(1)
  await sees(bia, `Lu${tag}`, false)

  expect(luErrors).toEqual([])
  expect(biaErrors).toEqual([])
})
