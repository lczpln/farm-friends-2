import { expect, type Page } from '@playwright/test'
import { cameraSettled, frames, openGame, startingAt, walkTo } from './game'
import { test } from './online'

/** The farm gate (maps/farm.tmj door "porteira") and the village gate (maps/vila.tmj, inside its forest border). */
const FARM_GATE = { near: [12, 33], door: [12, 35.5] } as const
const VILLAGE_GATE = { near: [39, 40], door: [39, 42.5] } as const
const VILLAGE_TEST_TIMEOUT_MS = 240_000
/**
 * Most texture memory (decoded, MB) a trip to the village may hold at once: dressing every NPC together once held
 * 1.1 GB and an iPhone's tab died (Lucas 2026-12-12); one look at a time, NPCs with only their cycles, it stays well below this.
 */
const VILLAGE_TRIP_PEAK_MB = 600
/** What coming home may hold beyond leaving it: the village's NPC dolls are freed with the village. */
const HOME_AGAIN_SLACK_MB = 10
/** How many frames a point must stay put on the page to count as settled (the bubbles pop in frame by frame). */
const SETTLE_FRAMES = 10

const sceneIs = (page: Page, key: string) =>
  page.waitForFunction((wanted) => window.__ff2world?.scene() === wanted, key)

/** A point on the page once it stops moving (the bubble's pop is done). */
async function settled(page: Page, read: () => Promise<{ x: number; y: number }>) {
  let last = await read()
  for (;;) {
    await frames(page, SETTLE_FRAMES)
    const now = await read()
    if (now.x === last.x && now.y === last.y) return now
    last = now
  }
}

/** Walks beside a gate (on whichever map plays), taps its door and chooses "Ir". */
async function goThroughGate(page: Page, near: readonly number[], door: readonly number[]): Promise<void> {
  await walkTo(page, near[0]!, near[1]!)
  await cameraSettled(page)
  const at = await page.evaluate(([u, v]) => window.__ff2world!.tileToPage(u!, v!), [door[0]!, door[1]!])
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
  // Both start beside the farm gate: the walk there is not what this checks.
  const luErrors = await openGame(lu, startingAt(FARM_GATE.near[0], FARM_GATE.near[1]))
  const biaErrors = await openGame(bia, startingAt(FARM_GATE.near[0], FARM_GATE.near[1]))

  const hensBefore = await lu.evaluate(() => window.__ff2entry!.hensShown())
  const farmTextures = await lu.evaluate(() => window.__ff2world!.textureMb())
  await lu.evaluate(() => window.__ff2world!.resetTexturePeak())
  await goThroughGate(lu, FARM_GATE.near, FARM_GATE.door)
  await sceneIs(lu, 'village')
  await lu.waitForFunction(() => window.__ff2world!.dollsDressing() === 0)
  expect(await lu.evaluate(() => window.__ff2world!.texturePeakMb())).toBeLessThan(VILLAGE_TRIP_PEAK_MB)
  // The village loads behind the loading hen on her straw bar, who leaves once it is in.
  expect(await lu.evaluate(() => window.__ff2entry!.hensShown())).toBeGreaterThan(hensBefore)
  await expect.poll(() => lu.evaluate(() => window.__ff2entry!.hen())).toBeNull()
  await goThroughGate(bia, FARM_GATE.near, FARM_GATE.door)
  await sceneIs(bia, 'village')

  // Both in the same copy of the village, each seeing the other (other checks may be walking there too).
  const sees = (page: Page, name: string, present = true) =>
    page.waitForFunction(([wanted, there]) => window.__ff2world!.otherPlayers().includes(wanted!) === there, [
      name,
      present,
    ] as const)
  await sees(lu, `Bia${tag}`)
  await sees(bia, `Lu${tag}`)

  // The server remembers the village: a reload opens it again.
  await lu.reload()
  await sceneIs(lu, 'village')

  // Home through the village gate, beside the farm gate.
  await goThroughGate(lu, VILLAGE_GATE.near, VILLAGE_GATE.door)
  await sceneIs(lu, 'farm')
  await lu.waitForFunction(() => window.__ff2?.ready === true)
  expect(await lu.evaluate(() => window.__ff2world!.textureMb())).toBeLessThan(farmTextures + HOME_AGAIN_SLACK_MB)
  const home = await lu.evaluate(() => window.__ff2world!.position())
  expect(Math.hypot(home.u - FARM_GATE.near[0], home.v - FARM_GATE.near[1])).toBeLessThan(1)
  await sees(bia, `Lu${tag}`, false)

  expect(luErrors).toEqual([])
  expect(biaErrors).toEqual([])
})
