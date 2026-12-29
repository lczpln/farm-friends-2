import {
  FARM_ROOM_JOIN_PATH,
  gateDoorOf,
  HORSE_ID,
  MINE_OPEN_LEVEL,
  pickaxeForOre,
  TREE_SEED,
  villageStretchBiome,
  type MineOre,
} from '@ff2/shared'
import { expect, type Page } from '@playwright/test'
import {
  BY_THE_MAILBOX,
  E2E_HOUR,
  goThroughGate,
  openGame,
  openVillage,
  readyAfterWalk,
  readWaitingLetter,
  stillOnPage,
  expectArrival,
  sceneIs,
  startingAt,
  trailDoor,
  TRAIL_VILLAGE_DOOR,
  walkTo,
} from './game'
import { signUp, test } from './online'

/** The farm gate (maps/farm.tmj door "porteira") and the village gate (maps/vila.tmj, beyond the forest border). */
const FARM_GATE = { near: [12, 33], door: [12, 35.5] } as const
const VILLAGE_GATE = { near: [39, 51], door: [39.5, 53.5] } as const
/** A 5:4 desktop fits the whole desktop HUD at its minimum art width (800 × 640) with less software rendering. */
const TRAVELLER_VIEWPORT = { width: 1200, height: 960 }
/** Bia only observes presence. A phone-sized canvas keeps her real village cheap to draw beside Lu's desktop. */
const OBSERVER_VIEWPORT = { width: 360, height: 640 }
const VILLAGE_TEST_TIMEOUT_MS = 300_000
/**
 * Peak decoded MB: dressing every NPC together once held 1.1 GB and killed an iPhone tab (Lucas 2026-12-12).
 */
const VILLAGE_TRIP_PEAK_MB = 600
/** What coming home may hold beyond leaving it: the village's NPC dolls are freed with the village. */
const HOME_AGAIN_SLACK_MB = 10
/** Measured once the farmer is dressed: until then the sheets of all they wear are held too, about 10 MB. */
async function settledTextureMb(page: Page): Promise<number> {
  await page.waitForFunction(() => window.__ff2world!.dollsDressing() === 0)
  return page.evaluate(() => window.__ff2world!.textureMb())
}

test('online: the farm gate leads out to the trail, its road to one shared village, the game reopens there, and back home', async ({
  page,
  newFarmer,
}) => {
  // Lu makes the full round trip, including a reload in the shared village.
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = Math.random().toString(36).slice(2, 6)
  // Stay on the village's stretch so both trips use real gates without crossing random extra biomes.
  const lu = await signUp(page, `Lu${tag}`, `Sitio Lu ${tag}`, villageStretchBiome())
  await lu.setViewportSize(TRAVELLER_VIEWPORT)
  // Bia's farm is there before the trail opens, so her gate stands on the same one; her game starts later.
  const bia = await newFarmer(`Bia${tag}`, `Sitio Bia ${tag}`)
  const luErrors = await openGame(lu, startingAt(FARM_GATE.near[0], FARM_GATE.near[1]))

  const hensBefore = await lu.evaluate(() => window.__ff2entry!.hensShown())
  const farmTextures = await settledTextureMb(lu)
  await lu.evaluate(() => window.__ff2world!.resetTexturePeak())
  await goThroughGate(lu, FARM_GATE.near, FARM_GATE.door)
  await sceneIs(lu, 'trail')
  await expectArrival(lu, 'Trilha', 'trail')
  await lu.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  const road = await trailDoor(lu, TRAIL_VILLAGE_DOOR)
  await goThroughGate(lu, road.near, road.door)
  await sceneIs(lu, 'village')
  await expectArrival(lu, 'Vila do Sino', 'village')
  await lu.waitForFunction(() => window.__ff2world!.dollsDressing() === 0)
  expect(await lu.evaluate(() => window.__ff2world!.texturePeakMb())).toBeLessThan(VILLAGE_TRIP_PEAK_MB)
  // The village loads behind the loading hen on her straw bar, who leaves once it is in.
  expect(await lu.evaluate(() => window.__ff2entry!.hensShown())).toBeGreaterThan(hensBefore)
  await expect.poll(() => lu.evaluate(() => window.__ff2entry!.hen())).toBeNull()

  // Tap the pine at (24, 28.2) in vila.tmj, which no building covers. Village trees are scenery (#458).
  await walkTo(lu, 31.5, 34)
  await readyAfterWalk(lu)
  const tree = await lu.evaluate(() => window.__ff2world!.tileToPage(23, 27.2))
  await lu.mouse.click(tree.x, tree.y)
  expect(await lu.evaluate(() => window.__ff2world!.bubbleActions())).toEqual(['walk'])

  // Only run a second live game while checking multiplayer presence.
  await bia.setViewportSize(OBSERVER_VIEWPORT)
  const biaErrors = await openVillage(bia, 'debug&tempo=chuva')

  // Both in the same copy of the village, each seeing the other (other checks may be walking there too).
  const sees = (page: Page, name: string, present = true) =>
    page.waitForFunction(([wanted, there]) => window.__ff2world!.otherPlayers().includes(wanted!) === there, [
      name,
      present,
    ] as const)
  const together = () => Promise.all([sees(lu, `Bia${tag}`), sees(bia, `Lu${tag}`)])
  await together()

  // The server remembers the village: a reload opens it again.
  const byTree = await lu.evaluate(() => window.__ff2world!.position())
  await lu.reload()
  await sceneIs(lu, 'village')
  await together()
  const resumed = await lu.evaluate(() => window.__ff2world!.position())
  expect(Math.hypot(resumed.u - byTree.u, resumed.v - byTree.v)).toBeLessThan(1)

  // Out through the village gate onto the trail, at the end of the village road, then home through the own gate.
  await goThroughGate(lu, VILLAGE_GATE.near, VILLAGE_GATE.door)
  await sceneIs(lu, 'trail')
  await expectArrival(lu, 'Trilha', 'trail')
  await sees(bia, `Lu${tag}`, false)
  // Bia, who is no friend of Lu's, comes out after them: everyone walks the same trail and sees each other (#671).
  await goThroughGate(bia, VILLAGE_GATE.near, VILLAGE_GATE.door)
  await sceneIs(bia, 'trail')
  await bia.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  await together()
  // The trail draws its weather as the other maps do (Lucas 2026-12-24): Bia's debug rain falls there too.
  await bia.waitForFunction(() => (window.__ff2world!.weather()?.drops ?? 0) > 0)
  // A farm made meanwhile gets its gate raised before them, on a lot kept for it.
  const newGate = gateDoorOf(`Sitio Novo ${tag}`)
  await newFarmer(`Novo${tag}`, `Sitio Novo ${tag}`)
  await lu.waitForFunction((door) => window.__ff2world!.trailDoors().some(({ name }) => name === door), newGate)
  await bia.close()
  await lu.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  const homeGate = await trailDoor(lu, gateDoorOf(`Sitio Lu ${tag}`))
  await goThroughGate(lu, homeGate.near, homeGate.door)
  await sceneIs(lu, 'farm')
  await expectArrival(lu, `Sitio Lu ${tag}`, villageStretchBiome())
  await lu.waitForFunction(() => window.__ff2?.ready === true)
  expect(await settledTextureMb(lu)).toBeLessThan(farmTextures + HOME_AGAIN_SLACK_MB)
  const home = await lu.evaluate(() => window.__ff2world!.position())
  expect(Math.hypot(home.u - FARM_GATE.near[0], home.v - FARM_GATE.near[1])).toBeLessThan(1)

  expect(luErrors).toEqual([])
  expect(biaErrors).toEqual([])
})

test('the village fixture requires a signed-in, unplayed farmer and cannot reset a village session', async ({
  request,
  newFarmer,
}) => {
  const path = '/api/e2e/village'
  expect((await request.post(path)).status()).toBe(401)
  const tag = Math.random().toString(36).slice(2, 6)
  const page = await newFarmer(`Sol${tag}`, `Sitio Sol ${tag}`)
  expect((await page.request.post(path)).status()).toBe(204)
  expect((await page.request.post(path)).status()).toBe(409)
})

/** Mine floor 1 (maps/mina-1.tmj): the ledge's door "para-morro" and the spot in front of it where the stair lands. */
const MINE_EXIT = { near: [12.5, 24.5], door: [12.5, 26.5] } as const
/** The mine mouth in the clearing past the Morro's bridge (maps/morro.tmj door "para-mina") and the spawn "da-mina" before it. */
const MINE_MOUTH = { near: [18.5, 9.6], door: [18.5, 8.5] } as const

/**
 * Taps each thing on the map and chooses the action in its bubbles, as fast as a finger goes: the farmer is still at the
 * first when the last is told, and the view stays where it was.
 */
async function chooseOnEach(page: Page, things: readonly (readonly [number, number])[], action: string): Promise<void> {
  const points = []
  for (const thing of things)
    points.push(await stillOnPage(page, () => page.evaluate(([u, v]) => window.__ff2world!.tileToPage(u, v), thing)))
  for (const point of points) {
    await page.mouse.click(point.x, point.y)
    await chooseAction(page, action)
  }
}

/** Taps an action among the bubbles, once it shows there. */
async function chooseAction(page: Page, action: string): Promise<void> {
  await page.waitForFunction((key) => window.__ff2world!.bubbleActions().includes(key), action)
  const bubble = await page.evaluate((key) => {
    const world = window.__ff2world!
    return world.bubblesOnPage()[world.bubbleActions().indexOf(key)]!
  }, action)
  await page.mouse.click(bubble.x, bubble.y)
}

/** The farmer is done with everything he was told. */
const choresDone = (page: Page) => page.waitForFunction(() => window.__ff2world!.chores().length === 0)

/** Of the day's rocks an iron pickaxe breaks, the two nearest each other: both in view from beside one of them. */
async function twoRocks(page: Page) {
  const rocks = (await page.evaluate(() => window.__ff2world!.mineRocks())).filter(
    ({ ore }) => pickaxeForOre(ore as MineOre).tier === 0,
  )
  const pairs = rocks.flatMap((a, i) =>
    rocks.slice(i + 1).map((b) => ({ a, b, apart: Math.hypot(a.u - b.u, a.v - b.v) })),
  )
  const { a, b } = pairs.reduce((nearest, pair) => (pair.apart < nearest.apart ? pair : nearest))
  return [a, b] as const
}

test('online: the mine letter opens the mouth; two rocks told in a row are broken; up to the Morro and back in through the mouth (#184)', async ({
  newFarmer,
}) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = Math.random().toString(36).slice(2, 6)
  const page = await newFarmer(`Mi${tag}`, `Sitio Mi ${tag}`)
  // Dona Cida's letter about the mine waits in the mailbox; reading it opens the mouth.
  const farmErrors = await openGame(page, `${startingAt(BY_THE_MAILBOX[0], BY_THE_MAILBOX[1])}&carta=mina`)
  await readWaitingLetter(page)
  // Down on floor 1 (dev builds start there, at the Nível that may mine), then across the ledge: the Morro opens
  // before the mouth.
  await page.goto(`/?debug&mina=1&nivel=${MINE_OPEN_LEVEL}&${E2E_HOUR}`)
  await sceneIs(page, 'mine')
  await expectArrival(page, 'A Lavra · Andar 1', 'mine')
  // Sent to a rock some steps away, he is told of the one beside him too: neither order calls the other off.
  const [beside, away] = await twoRocks(page)
  await walkTo(page, beside.u, beside.v)
  await chooseOnEach(
    page,
    [away, beside].map(({ u, v }) => [u, v] as const),
    'mine',
  )
  // Opening the bag during an order must not stop swings or the next queued rock.
  const bag = await page.evaluate(() => window.__ff2world!.bagButtonOnPage()!)
  await page.mouse.click(bag.x, bag.y)
  await page.waitForFunction(() => window.__ff2world!.bagStackCount(0) !== null)
  await choresDone(page)
  expect(await page.evaluate(() => window.__ff2world!.bagStackCount(0))).not.toBeNull()
  await page.mouse.click(bag.x, bag.y)
  const standing = (await page.evaluate(() => window.__ff2world!.mineRocks())).map(({ id }) => id)
  expect(standing).not.toContain(away.id)
  expect(standing).not.toContain(beside.id)
  await goThroughGate(page, MINE_EXIT.near, MINE_EXIT.door)
  await sceneIs(page, 'morro')
  const up = await page.evaluate(() => window.__ff2world!.position())
  expect(Math.hypot(up.u - MINE_MOUTH.near[0], up.v - MINE_MOUTH.near[1])).toBeLessThan(1)
  // And back in through the open mouth.
  await goThroughGate(page, MINE_MOUTH.near, MINE_MOUTH.door)
  await sceneIs(page, 'mine')
  // Reaching floor 11 opens its cart stop for good: ride to 1 and the cart's list offers 6 and 11 (#649).
  await page.goto(`/?debug&mina=11&${E2E_HOUR}`)
  await sceneIs(page, 'mine')
  await rideCart(page, MINE_CART_BY_FLOOR[11], 'Andar 1')
  await arrivedOnFloor(page, 1)
  await page.goto(`/?debug&${E2E_HOUR}`)
  await sceneIs(page, 'mine')
  await rideCart(page, MINE_CART_BY_FLOOR[1], 'Andar 11')
  await arrivedOnFloor(page, 11)
  expect(farmErrors).toEqual([])
})

/** On maps/morro.tmj: two young trees beside the path past the bridge, and the forest sign before it (#321). */
const FOREST_TREE = [11.5, 17.5] as const
const NEXT_FOREST_TREE = [9.5, 17.5] as const
/** The board, not the foot: a tap between the sign's legs is a tap on the grass. */
const FOREST_SIGN_BOARD = [2.4, 17.3] as const

/** Takes the tree seed out of the Bolsa into the hand on the Morro. */
async function takeTreeSeed(page: Page): Promise<void> {
  const tap = async (point: { x: number; y: number }) => page.mouse.click(point.x, point.y)
  await tap(await stillOnPage(page, () => page.evaluate(() => window.__ff2world!.bagButtonOnPage()!)))
  const index = await page.waitForFunction((id) => {
    const at = Array.from({ length: 20 }, (_, i) => window.__ff2world!.bagItem(i)).indexOf(id)
    return at >= 0 ? { at } : null
  }, TREE_SEED.id)
  const { at } = (await index.jsonValue())!
  // The cells have a place only once the sheet is up.
  await page.waitForFunction((i) => window.__ff2world!.bagCellOnPage(i), at)
  await tap(await stillOnPage(page, () => page.evaluate((i) => window.__ff2world!.bagCellOnPage(i)!, at)))
  await page.waitForFunction(() => window.__ff2world!.bagActionLabel() === 'Plantar')
  await tap(await stillOnPage(page, () => page.evaluate(() => window.__ff2world!.bagActionOnPage()!)))
  await page.waitForFunction(() => window.__ff2world!.forestSeedInHand())
}

/** Waits until the farmer sits in the saddle, or stands on foot again. */
const riding = (page: Page, wanted: boolean) =>
  page.waitForFunction((is) => window.__ff2world!.isRiding() === is, wanted)

test('online: a horse carries its rider down the eastern road to the hill, waits while they work there, and they walk back (#320, #888)', async ({
  newFarmer,
}) => {
  const tag = Math.random().toString(36).slice(2, 6)
  const page = await newFarmer('Ipe' + tag, 'Recanto ' + tag)
  await page.setViewportSize(OBSERVER_VIEWPORT)
  const seeds = await page.request.post(FARM_ROOM_JOIN_PATH, {
    data: {
      startAs: { items: { [TREE_SEED.id]: 2 }, horse: HORSE_ID.pony },
    },
  })
  expect(seeds.status()).toBe(200)
  const errors = await openVillage(page, 'debug&tempo=chuva')
  await goThroughGate(page, [49.5, 29.5], [52.5, 29.5])
  await sceneIs(page, 'morro')
  await expectArrival(page, 'Morro de todos', 'morro')
  // The hill draws its weather as the other maps do (Lucas 2026-12-24).
  await page.waitForFunction(() => (window.__ff2world!.weather()?.drops ?? 0) > 0)
  expect((await page.evaluate(() => window.__ff2world!.position())).u).toBeCloseTo(1.5)
  await riding(page, true)
  // Off the horse and on again by its own bubbles.
  const lane = await walkTo(page, 8, 19.5)
  await chooseOnEach(page, [[lane.u, lane.v]], 'dismount')
  await riding(page, false)
  await page.keyboard.press('e')
  await chooseAction(page, 'mount')
  await riding(page, true)
  expect((await walkTo(page, 11.5, 19.5)).u).toBeGreaterThan(10)
  // The forest sign (#321): fell two young trees beside the path, the second told while he is at the first, then read the
  // sign's Cortaram tab on the way out.
  const trees = [FOREST_TREE, NEXT_FOREST_TREE]
  await chooseOnEach(page, trees, 'chop')
  await choresDone(page)
  // An axe is swung on foot: they got off by themselves.
  await riding(page, false)
  // Their stumps pulled, a place takes a seed from the Bolsa, as on the farm, and then no other fits there.
  await chooseOnEach(page, trees, 'chop')
  const hasRoom = ([u, v]: readonly number[], room: boolean) =>
    page.waitForFunction(
      ([u, v, wanted]) => window.__ff2world!.forestFreeCells().some((cell) => cell.u === u && cell.v === v) === wanted,
      [Math.floor(u!), Math.floor(v!), room] as const,
    )
  for (const tree of trees) await hasRoom(tree, true)
  await choresDone(page)
  await takeTreeSeed(page)
  const spot = await stillOnPage(page, () =>
    page.evaluate(([u, v]) => window.__ff2world!.tileToPage(u!, v!), [...FOREST_TREE]),
  )
  await page.mouse.click(spot.x, spot.y)
  await hasRoom(FOREST_TREE, false)
  const done = await stillOnPage(page, () => page.evaluate(() => window.__ff2world!.seedDoneButtonOnPage()!))
  await page.mouse.click(done.x, done.y)
  await page.waitForFunction(() => !window.__ff2world!.forestSeedInHand())
  await walkTo(page, 4.5, 19.5)
  await chooseOnEach(page, [FOREST_SIGN_BOARD], 'forest-ranking')
  const opened = await page.waitForFunction(() => window.__ff2world!.forestRanking())
  const planters = (await opened.jsonValue())!
  expect(planters.tab).toBe(0)
  expect(planters.names).toContain('Ipe' + tag)
  const felled = await page.evaluate(() => window.__ff2world!.forestRankingTabOnPage(1)!)
  await page.mouse.click(felled.x, felled.y)
  const cut = await page.waitForFunction(() => {
    const sheet = window.__ff2world!.forestRanking()
    return sheet?.tab === 1 ? sheet : null
  })
  expect((await cut.jsonValue())!.names).toContain('Ipe' + tag)
  await page.mouse.click(OBSERVER_VIEWPORT.width / 2, 12)
  await page.waitForFunction(() => !window.__ff2world!.forestRanking())
  await goThroughGate(page, [2.5, 19.5], [0.5, 19.5])
  await sceneIs(page, 'village')
  await expectArrival(page, 'Vila do Sino', 'village')
  expect((await page.evaluate(() => window.__ff2world!.position())).u).toBeCloseTo(51.5)
  expect(errors).toEqual([])
})

/** The ride restarts the same scene, so the floor's own sign is what says it arrived (the last one may still show). */
const arrivedOnFloor = (page: Page, floor: number) =>
  page.waitForFunction(
    (label) => window.__ff2world?.placeSigns()?.some((sign) => sign.label === label),
    `A Lavra · Andar ${floor}`,
  )

/** Where each cart floor's map stands the rider (spawn "da-cacamba"), beside the cart. */
const MINE_CART_BY_FLOOR = { 1: [11.6, 16], 11: [13.5, 22.3] } as const

/** From beside the cart, turns its bubble into the list, folds it back by tapping outside, and rides from the list. */
async function rideCart(page: Page, beside: readonly [number, number], label: string) {
  await walkTo(page, ...beside)
  await page.keyboard.press('e')
  await tapBubble(page, 'Viajar')
  await page.waitForFunction((wanted) => window.__ff2world!.bubbleLabels().includes(wanted), label)
  // A tap outside folds the list back into the cart's bubble.
  await page.mouse.click(30, 200)
  await tapBubble(page, 'Viajar')
  await tapBubble(page, label)
}

async function tapBubble(page: Page, label: string) {
  await page.waitForFunction((wanted) => window.__ff2world!.bubbleLabels().includes(wanted), label)
  // The list's rows fly in: tap where the bubble has come to rest.
  const point = await stillOnPage(page, async () =>
    page.evaluate((wanted) => {
      const world = window.__ff2world!
      return world.bubblesOnPage()[world.bubbleLabels().indexOf(wanted)]!
    }, label),
  )
  await page.mouse.click(point.x, point.y)
}
