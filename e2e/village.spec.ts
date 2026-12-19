import { expect, type Page } from '@playwright/test'
import {
  BY_THE_MAILBOX,
  cameraSettled,
  E2E_HOUR,
  goThroughGate,
  openGame,
  readWaitingLetter,
  sceneIs,
  startingAt,
  trailDoor,
  TRAIL_HOME_DOOR,
  TRAIL_VILLAGE_DOOR,
  walkTo,
} from './game'
import { test } from './online'

/** The farm gate (maps/farm.tmj door "porteira") and the village gate (maps/vila.tmj, inside its forest border). */
const FARM_GATE = { near: [12, 33], door: [12, 35.5] } as const
const VILLAGE_GATE = { near: [39, 40], door: [39, 42.5] } as const
const VILLAGE_TEST_TIMEOUT_MS = 300_000
/**
 * Most texture memory (decoded, MB) a trip to the village may hold at once: dressing every NPC together once held
 * 1.1 GB and an iPhone's tab died (Lucas 2026-12-12); one look at a time, NPCs with only their cycles, it stays well below this.
 */
const VILLAGE_TRIP_PEAK_MB = 600
/** What coming home may hold beyond leaving it: the village's NPC dolls are freed with the village. */
const HOME_AGAIN_SLACK_MB = 10

test('online: the farm gate leads out to the trail, its road to one shared village, the game reopens there, and back home', async ({
  newFarmer,
}) => {
  // Five trips, a reload and six walks (the trail between farm and village, #337): about 30 s locally, and CI runners are about 4.5x slower (the whole suite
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
  await sceneIs(lu, 'trail')
  await lu.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  const road = await trailDoor(lu, TRAIL_VILLAGE_DOOR)
  await goThroughGate(lu, road.near, road.door)
  await sceneIs(lu, 'village')
  await lu.waitForFunction(() => window.__ff2world!.dollsDressing() === 0)
  expect(await lu.evaluate(() => window.__ff2world!.texturePeakMb())).toBeLessThan(VILLAGE_TRIP_PEAK_MB)
  // The village loads behind the loading hen on her straw bar, who leaves once it is in.
  expect(await lu.evaluate(() => window.__ff2entry!.hensShown())).toBeGreaterThan(hensBefore)
  await expect.poll(() => lu.evaluate(() => window.__ff2entry!.hen())).toBeNull()

  // Tap the trunk of the pine at (28, 38) in vila.tmj. Village trees are scenery (#458).
  await walkTo(lu, 31, 38)
  await cameraSettled(lu)
  const pine = await lu.evaluate(() => window.__ff2world!.tileToPage(27, 37))
  await lu.mouse.click(pine.x, pine.y)
  expect(await lu.evaluate(() => window.__ff2world!.bubbleActions())).toEqual(['walk'])

  await goThroughGate(bia, FARM_GATE.near, FARM_GATE.door)
  await sceneIs(bia, 'trail')
  await bia.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  const biaRoad = await trailDoor(bia, TRAIL_VILLAGE_DOOR)
  await goThroughGate(bia, biaRoad.near, biaRoad.door)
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

  // Out through the village gate onto the trail, at the end of the village road, then home through the own gate.
  await goThroughGate(lu, VILLAGE_GATE.near, VILLAGE_GATE.door)
  await sceneIs(lu, 'trail')
  await lu.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  const homeGate = await trailDoor(lu, TRAIL_HOME_DOOR)
  await goThroughGate(lu, homeGate.near, homeGate.door)
  await sceneIs(lu, 'farm')
  await lu.waitForFunction(() => window.__ff2?.ready === true)
  expect(await lu.evaluate(() => window.__ff2world!.textureMb())).toBeLessThan(farmTextures + HOME_AGAIN_SLACK_MB)
  const home = await lu.evaluate(() => window.__ff2world!.position())
  expect(Math.hypot(home.u - FARM_GATE.near[0], home.v - FARM_GATE.near[1])).toBeLessThan(1)
  await sees(bia, `Lu${tag}`, false)

  expect(luErrors).toEqual([])
  expect(biaErrors).toEqual([])
})

/** Mine floor 1 (maps/mina-1.tmj): the hole's door "para-vila" and the spot in front of it where the stair lands. */
const MINE_HOLE = { near: [14.5, 16], door: [14.5, 14.5] } as const
/** The mine mouth at the end of the serra lane (maps/vila.tmj door "para-mina") and the spawn "da-mina" before it. */
const MINE_MOUTH = { near: [23.5, 11.6], door: [23.5, 10.5] } as const

test('online: the mine letter opens the mouth; up the hole to the village and back in through the mouth (#184)', async ({
  newFarmer,
}) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = Math.random().toString(36).slice(2, 6)
  const page = await newFarmer(`Mi${tag}`, `Sitio Mi ${tag}`)
  // Dona Cida's letter about the mine waits in the mailbox; reading it opens the mouth.
  const farmErrors = await openGame(page, `${startingAt(BY_THE_MAILBOX[0], BY_THE_MAILBOX[1])}&carta=mina`)
  await readWaitingLetter(page)
  // Down on floor 1 (dev builds start there), then up the hole: the village opens before the mouth.
  await page.goto(`/?debug&mina=1&${E2E_HOUR}`)
  await sceneIs(page, 'mine')
  await goThroughGate(page, MINE_HOLE.near, MINE_HOLE.door)
  await sceneIs(page, 'village')
  const up = await page.evaluate(() => window.__ff2world!.position())
  expect(Math.hypot(up.u - MINE_MOUTH.near[0], up.v - MINE_MOUTH.near[1])).toBeLessThan(1)
  // And back in through the open mouth.
  await goThroughGate(page, MINE_MOUTH.near, MINE_MOUTH.door)
  await sceneIs(page, 'mine')
  expect(farmErrors).toEqual([])
})
