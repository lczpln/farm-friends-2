import { readFileSync } from 'node:fs'
import {
  ANA_TIPS,
  BUILD_ID,
  BREJO_PAD,
  fairPieceOf,
  INVENTORY,
  brazilClock,
  BREJO_LARVAE_QTY,
  CARPENTRY_LINES,
  CROPS,
  DEV_CLOCK_PATH,
  GARDEN_STEPS,
  gateDoorOf,
  isNightHour,
  loadTiledMap,
  NPC_LINES,
  PLACED_BUILDS,
  npcSpawn,
  REPAIRS,
  smeltPrice,
  stallUnitPrice,
  villageStretchBiome,
  VILLAGE_NPC_IDS,
  VILLAGE_NPCS,
  type TiledMap,
} from '@ff2/shared'
import { expect, type Page } from '@playwright/test'
import { JAR_TEXT } from '../apps/client/src/constants/porchJar'
import { XP_LABEL } from '../apps/client/src/constants/ui'
import {
  api,
  BY_THE_MAILBOX,
  MAILBOX_TAP,
  tapMailBubble,
  bubbleOf,
  cameraSettled,
  chooseOnEach,
  choresDone,
  goThroughGate,
  sceneIs,
  trailDoor,
  openGame,
  openMap,
  openVillage,
  readyAfterWalk,
  plantByDrag,
  settled,
  startingAt,
  stillOnPage,
  tapTile,
  tileOnPage,
  waitForWorkDone,
  walkTo,
  dialogOnPage,
} from './game'
import { befriend, test } from './online'

const HOUR_MS = 3_600_000
const BRAZIL_UTC_OFFSET_MS = -3 * HOUR_MS
const DAY_MS = 24 * HOUR_MS
const NIGHT_HOUR = 22
/** From NIGHT_HOUR to 06:00, once the orders are in the mailbox (05:00). */
const HOURS_TO_THE_MAIL = 8
const MIDDAY_HOUR = 12
const NO_OFFSET = 0
/** Réis to pay the first garden step (3,200) with some left. */
const GATE_REIS = 4_000
/** The garden cell nearest its middle (maps/farm.tmj field u 17-24, v 16-23; the 4x4 garden is u 18-21, v 17-20). */
const PLOT = { u: 19, v: 18 }
/** The plot's middle, where a tap lands. */
const PLOT_TAP = { u: PLOT.u + 0.5, v: PLOT.v + 0.5 }
/** Beside the field, where the can in hand is put away. */
const OFF_FIELD = { u: 15.5, v: 18.5 }
/** A point on the shipping box's sprite by the gate, and a free spot beside it. */
const SHIPPING_BOX_TAP = { u: 9.7, v: 31.0 }
const BY_THE_BOX = { u: 10.5, v: 32.5 }
/** Far past a radish's growth, well within one watering (the soil stays wet). */
const RIPEN_OFFSET_MS = HOUR_MS
/** Hours away waiting in the jar on the porch (#206): enough bonus to double a radish's XP. */
const JAR_HOURS = 9
/** A morning hour, when Ana and Tio Cedinho stand at their posts (the village opens 05-19 Brasília). */
const VILLAGE_HOUR = 10
const VILLAGE_MAP_FILE = 'maps/vila.tmj'
/** How near its post an NPC counts as standing there, in tiles. */
const AT_POST_TILES = 0.1
/** The doghouse's first level (#271); the player starts with a little more réis than it costs. */
const CASINHA = REPAIRS.casinha[0]!
const CARPENTRY_REIS = CASINHA.reis + 500
/** Tap a figure on its body, above the foot (CSS px). */
const ABOVE_FOOT_PX = 24
/** The village NPC walks: like the village spec, well past test.slow() on CI. */
const VILLAGE_TEST_TIMEOUT_MS = 300_000
/** What Tio Cedinho calls the player in his lines. */
const NEPHEW_WORDS = ['sobrinho', 'sobrinha']
const unique = () => Math.random().toString(36).slice(2, 6)

/** Taps the garden sign by the gate (#139). */
async function tapGardenSign(page: Page): Promise<void> {
  const sign = await api(page, () => window.__ff2!.gardenSignOnPage())
  expect(sign).not.toBeNull()
  await page.mouse.click(sign!.x, sign!.y)
}

/** How far the server's clock must move for it to be `hour` o'clock in Brasília now. */
function offsetToBrazilHour(hour: number): number {
  const now = Date.now()
  const brazilNow = now + BRAZIL_UTC_OFFSET_MS
  const target = Math.floor(brazilNow / DAY_MS) * DAY_MS + hour * HOUR_MS - BRAZIL_UTC_OFFSET_MS
  return target - now
}

async function setClockOffset({ request }: Pick<Page, 'request'>, offsetMs: number): Promise<number> {
  return (await request.post(DEV_CLOCK_PATH, { data: { offsetMs } })).status()
}

// Not through a page of the test: when a test runs out of time its pages are closed, so the clock would stay where it
// was, and the error of that would hide the step the test stopped at.
test.afterEach(async ({ request }) => {
  await setClockOffset({ request }, NO_OFFSET)
})

/**
 * Opens the village by day with everybody at their posts. The copy left by the test before lives on for a while, and
 * run after 19:00 its NPCs went home when that test put the clock back, so they may still be walking to their posts.
 */
async function openVillageByDay(page: Page, query?: string): Promise<string[]> {
  expect(await setClockOffset(page, offsetToBrazilHour(VILLAGE_HOUR))).toBe(200)
  const errors = await openVillage(page, query)
  const { spawns } = loadTiledMap(JSON.parse(readFileSync(VILLAGE_MAP_FILE, 'utf8')) as TiledMap)
  const posts = VILLAGE_NPC_IDS.map((id) => ({ name: VILLAGE_NPCS[id].name, ...spawns.get(npcSpawn(id, 'posto'))! }))
  await page.waitForFunction(
    ({ posts, within }) => {
      const npcs = window.__ff2world!.npcs()
      return posts.every((post) =>
        npcs.some((npc) => npc.name === post.name && Math.hypot(npc.u - post.x, npc.v - post.y) <= within),
      )
    },
    { posts, within: AT_POST_TILES },
  )
  return errors
}

/** Waits until Tio Cedinho's box shows this step (null: none) and the doc is at `docStep`. */
async function tourAt(page: Page, step: string | null, docStep: string = step ?? 'fim'): Promise<void> {
  await page.waitForFunction(
    ([shown, inDoc]) => {
      const tour = window.__ff2!.tour()
      return tour.step === shown && tour.hand === (shown !== null) && window.__ff2!.player().tourStep === inDoc
    },
    [step, docStep] as const,
  )
}

/** The tour sends the view to the shipping box, then back to the farmer. */
async function glanceAtBox(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__ff2!.tour().guidesView)
  await page.waitForFunction(() => !window.__ff2!.tour().guidesView)
  await cameraSettled(page)
}

/**
 * The dev hooks (Lucas 2026-12-15) change what the whole server sees, so this file runs in its own project, after the
 * others (playwright.config.ts), and puts the clock back when it is done.
 */
test('dev: a player starts at the Nível and with the réis the query asks, and pays the garden sign (#139)', async ({
  newFarmer,
}) => {
  const tag = unique()
  const owner = await newFarmer(`Nivel${tag}`, `Sitio Nivel ${tag}`)
  const errors = await openGame(owner, `debug&nivel=5&reis=${GATE_REIS}`)
  expect(await api(owner, () => window.__ff2!.player())).toMatchObject({
    level: 5,
    xp: 0,
    reis: GATE_REIS,
    garden: { cols: 4, rows: 4 },
  })
  // A tap on the sign selects it like any piece: its bubbles open, "Aumentar" with the price under it (Lucas 2026-12-16).
  await tapGardenSign(owner)
  await owner.waitForFunction(() => window.__ff2!.bubbleOptions().some((o) => o.action === 'grow-garden'))
  const grow = await bubbleOf(owner, 'grow-garden')
  // A tap on it walks the farmer to the sign and pays; the server grows the fence a column.
  await owner.mouse.click(grow.x, grow.y)
  await owner.waitForFunction(() => window.__ff2!.player().garden.cols === 5)
  await owner.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  expect(await api(owner, () => window.__ff2!.player())).toMatchObject({
    reis: GATE_REIS - GARDEN_STEPS[0]!.price,
    garden: { cols: 5, rows: 4 },
  })
  // The next step waits for its Nível (12, #411): the bubble says so under it.
  await owner.waitForFunction(() => !window.__ff2!.gardenBusy())
  // The view glides back to the farmer once the show is over.
  await cameraSettled(owner)
  await tapGardenSign(owner)
  await owner.waitForFunction(
    (caption) => window.__ff2!.bubbleOptions().some((o) => o.action === 'grow-garden' && o.caption === caption),
    `Nível ${GARDEN_STEPS[1]!.level}`,
  )
  expect(errors).toEqual([])
})

test('dev: the server clock jumps to an hour of the day and the farm shows its light', async ({ newFarmer }) => {
  const tag = unique()
  const owner = await newFarmer(`Hora${tag}`, `Sitio Hora ${tag}`)
  // Jump to the hour the real clock is not at, so the jump is what the light shows.
  const nightNow = isNightHour(brazilClock(Date.now()).hour)
  expect(await setClockOffset(owner, offsetToBrazilHour(nightNow ? MIDDAY_HOUR : NIGHT_HOUR))).toBe(200)
  // An empty `hora=` leaves the light to the game clock, which follows the server's.
  const errors = await openGame(owner, 'debug&hora=')
  await owner.waitForFunction((night) => {
    const light = window.__ff2world?.lighting()
    return light !== undefined && (light.lights === 1) === night
  }, !nightNow)
  expect(errors).toEqual([])
})

test('dev: Ana offers Dica alongside Conversar and says a fishing tip (#328)', async ({ newFarmer }) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer(`Lia${tag}`, `Sitio Lia ${tag}`)
  const errors = await openVillageByDay(owner)
  const found = await owner.waitForFunction(() => window.__ff2world!.npcs().find((npc) => npc.name === 'Ana'))
  const ana = (await found.jsonValue())!
  await walkTo(owner, ana.u + 1.5, ana.v + 0.3)
  await cameraSettled(owner)
  const body = await owner.evaluate(([u, v]) => window.__ff2world!.tileToPage(u!, v!), [ana.u, ana.v])
  await owner.mouse.click(body.x, body.y - ABOVE_FOOT_PX)
  await owner.waitForFunction(() => window.__ff2world!.bubbleActions().includes('talk'))
  const actions = await owner.evaluate(() => window.__ff2world!.bubbleActions())
  expect(actions).toContain('tip')
  expect(actions).toContain('fishing-shop')
  const tip = await stillOnPage(owner, () =>
    owner.evaluate((i) => window.__ff2world!.bubblesOnPage()[i]!, actions.indexOf('tip')),
  )
  await owner.mouse.click(tip.x, tip.y)
  const spoken = await owner.waitForFunction(() => window.__ff2world!.npcLine())
  expect(await spoken.jsonValue()).toEqual({ npc: 'ana', line: ANA_TIPS[0] })
  expect(errors).toEqual([])
})

test("dev: Tio Cedinho's tour walks a new farmer from sowing to the first sale, once (#137), and the jar of the hours away doubles the harvest (#206)", async ({
  newFarmer,
}) => {
  const tag = unique()
  const owner = await newFarmer(`Tour${tag}`, `Sitio Tour ${tag}`)
  const query = `${startingAt(21.5, 21.5)}&tour`
  const errors = await openGame(owner, query)
  // Step 1: sow a radish in the garden's tilled soil (the hand points there).
  await tourAt(owner, 'plantar')
  await plantByDrag(owner, 'semente-rabanete', [[PLOT_TAP.u, PLOT_TAP.v]])
  await waitForWorkDone(owner)
  // Step 2: water it; then nothing shows while it grows.
  await tourAt(owner, 'regar')
  await tapTile(owner, PLOT_TAP.u, PLOT_TAP.v)
  const water = await bubbleOf(owner, 'water')
  await owner.mouse.click(water.x, water.y)
  await owner.waitForFunction(([u, v]) => window.__ff2!.tile(u!, v!)?.wet === true, [PLOT.u, PLOT.v])
  await tapTile(owner, OFF_FIELD.u, OFF_FIELD.v)
  await tourAt(owner, null, 'crescer')
  await owner.waitForFunction(() => window.__ff2!.pendingCommands() === 0)

  // The radish ripens on the server's clock; the game opened again resumes at the same step (nothing to show).
  expect(await setClockOffset(owner, RIPEN_OFFSET_MS)).toBe(200)
  errors.push(...(await openGame(owner, `${query}&pote=${JAR_HOURS}`)))
  await tourAt(owner, null, 'crescer')
  // The jar on the porch opens by itself and, this first time, says what it gives.
  await owner.waitForFunction((told) => window.__ff2!.porchJar()?.told === told, JAR_TEXT.told.name)
  expect(await api(owner, () => window.__ff2!.porchJar())).toMatchObject({ waiting: 0 })
  await owner.waitForFunction(([u, v]) => window.__ff2!.tile(u!, v!)?.ripe === true, [PLOT.u, PLOT.v])
  const plot = await tileOnPage(owner, PLOT_TAP.u, PLOT_TAP.v)
  // The label is gone within two seconds: watch for it from before the harvest, however slow the runner is.
  await Promise.all([
    owner.waitForFunction(
      (double) => window.__ff2!.floatingTexts().some((text) => text.endsWith(double)),
      XP_LABEL.bonus.double,
    ),
    owner.mouse.dblclick(plot.x, plot.y),
  ])
  // Step 3: put the harvest in the shipping box; the first item in ends the tour.
  await tourAt(owner, 'vender')
  // The view goes to the box on its own and comes back to the farmer.
  await glanceAtBox(owner)
  errors.push(...(await openGame(owner, startingAt(BY_THE_BOX.u, BY_THE_BOX.v) + '&tour')))
  await tourAt(owner, 'vender')
  await glanceAtBox(owner)
  await tapTile(owner, SHIPPING_BOX_TAP.u, SHIPPING_BOX_TAP.v)
  const ship = await bubbleOf(owner, 'ship')
  await owner.mouse.click(ship.x, ship.y)
  const radish = await settled(owner, (i) => window.__ff2!.bagCellOnPage(i), 0)
  await owner.mouse.click(radish.x, radish.y)
  const send = await settled(owner, () => window.__ff2!.bagActionOnPage(), 0)
  await owner.mouse.click(send.x, send.y)
  await owner.waitForFunction(() => window.__ff2!.player().tourStep === 'fim')
  await owner.waitForFunction(() => window.__ff2!.pendingCommands() === 0)

  // Done is done: the game opened again shows no tour.
  errors.push(...(await openGame(owner, query)))
  await tourAt(owner, null)
  expect(errors).toEqual([])
})

async function openVillageShop(owner: Page, target: string | { u: number; v: number }, action: string) {
  await tapNpc(owner, target, action)
  await owner.waitForFunction(() => window.__ff2world!.bagActionOnPage())
}

/** The end of a line, which shows once the whole of it is typed. */
const lastWordOf = (line: string) => line.slice(line.lastIndexOf(' ') + 1)

/** Walks up to someone (or a spot) and picks an action from their bubbles. */
async function tapNpc(owner: Page, target: string | { u: number; v: number }, action: string) {
  const spot =
    typeof target === 'string'
      ? await (
          await owner.waitForFunction((name) => window.__ff2world!.npcs().find((npc) => npc.name === name), target)
        ).jsonValue()
      : target
  if (!spot) throw new Error('Shopkeeper not present')
  if (target === 'Ana') await walkTo(owner, spot.u + 1.5, spot.v + 0.3)
  else await walkTo(owner, spot.u + 1, spot.v + 1)
  await cameraSettled(owner)
  const body = await owner.evaluate(({ u, v }) => window.__ff2world!.tileToPage(u, v), spot)
  await owner.mouse.click(body.x, body.y - ABOVE_FOOT_PX)
  await chooseVillageAction(owner, action)
}

async function chooseVillageAction(owner: Page, action: string) {
  await owner.waitForFunction((key) => window.__ff2world!.bubbleActions().includes(key), action)
  const index = (await owner.evaluate(() => window.__ff2world!.bubbleActions())).indexOf(action)
  const bubble = await stillOnPage(owner, () => owner.evaluate((i) => window.__ff2world!.bubblesOnPage()[i]!, index))
  await owner.mouse.click(bubble.x, bubble.y)
}

async function pressShopAction(owner: Page) {
  const button = await settled(owner, () => window.__ff2world!.bagActionOnPage(), 0)
  await owner.mouse.click(button.x, button.y)
}

test('dev: Ana sells one rod and a chosen bait quantity, both usable from the Bolsa, and buys fish (#328)', async ({
  newFarmer,
}) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer(`Isca${tag}`, `Sitio Peixe ${tag}`)
  const errors = await openVillageByDay(owner, 'debug&nivel=18&reis=5000&bolsa=melancia:5,peixe-tilapia:3')
  await openVillageShop(owner, 'Ana', 'fishing-shop')
  const select = async (itemId: string) => {
    const index = await owner.evaluate(
      ({ itemId, limit }) => Array.from({ length: limit }, (_, i) => window.__ff2world!.bagItem(i)).indexOf(itemId),
      { itemId, limit: INVENTORY.bagSlots },
    )
    expect(index).toBeGreaterThanOrEqual(0)
    const cell = await settled(owner, (i) => window.__ff2world!.bagCellOnPage(i), index)
    await owner.mouse.click(cell.x, cell.y)
    return index
  }
  const rod = 'ferramenta-vara-bronze'
  const bait = 'isca-boa'
  const bronze = await select(rod)
  expect(await owner.evaluate(() => window.__ff2world!.reis())).toBe(5000)
  await pressShopAction(owner)
  await owner.waitForFunction((i) => window.__ff2world!.bagStackCount(i) === 1, bronze)
  expect(await owner.evaluate(() => window.__ff2world!.reis())).toBe(1000)
  const tab = await settled(owner, (i) => window.__ff2world!.bagTabOnPage(i), 1)
  await owner.mouse.click(tab.x, tab.y)
  await owner.waitForFunction(() => window.__ff2world!.bagItem(0) === 'isca-minhoca')
  const selectedBait = await select(bait)
  const plus = await settled(owner, () => window.__ff2world!.bagQuantityOnPage('plus'), 0)
  await owner.mouse.click(plus.x, plus.y)
  expect(await owner.evaluate(() => window.__ff2world!.bagQuantity())).toBe(2)
  await pressShopAction(owner)
  await owner.waitForFunction((i) => window.__ff2world!.bagStackCount(i) === 2, selectedBait)
  expect(await owner.evaluate(() => window.__ff2world!.reis())).toBe(950)
  const selling = await settled(owner, (i) => window.__ff2world!.bagTabOnPage(i), 2)
  await owner.mouse.click(selling.x, selling.y)
  // What she buys comes first, and a sale starts at the whole stack.
  await owner.waitForFunction(() => window.__ff2world!.bagItem(0) === 'peixe-tilapia')
  await pressShopAction(owner)
  const purse = 950 + 3 * stallUnitPrice({ itemId: 'peixe-tilapia', quality: 0 })
  await owner.waitForFunction((expected) => window.__ff2world!.reis() === expected, purse)
  const bag = await owner.evaluate(() => window.__ff2world!.bagButtonOnPage()!)
  await owner.mouse.click(bag.x, bag.y)
  await owner.waitForFunction(
    () => window.__ff2world!.bagTabOnPage(1) === null && window.__ff2world!.bagItem(0) !== 'isca-minhoca',
  )
  await select(rod)
  await pressShopAction(owner)
  await owner.waitForFunction((id) => window.__ff2world!.fishingGear()?.rod === id, rod)
  await select(bait)
  await pressShopAction(owner)
  await owner.waitForFunction((id) => window.__ff2world!.fishingGear()?.bait === id, bait)
  await pressShopAction(owner)
  await owner.waitForFunction(() => !window.__ff2world!.fishingGear()?.bait)
  await select('ferramenta-vara')
  await pressShopAction(owner)
  await owner.waitForFunction(() => window.__ff2world!.fishingGear()?.rod === 'ferramenta-vara')
  expect(errors).toEqual([])
})

test('dev: Ana takes an isca boa order at night, charges once and mails it for collection the next day (#328)', async ({
  newFarmer,
}) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  // On the village's stretch, so the walk home from the village road crosses no other biome's gates.
  const owner = await newFarmer(`Pesca${tag}`, `Sitio Anzol ${tag}`, villageStretchBiome())
  const night = offsetToBrazilHour(NIGHT_HOUR)
  expect(await setClockOffset(owner, night)).toBe(200)
  const errors = await openVillage(owner, 'debug&nivel=18&hora=')
  await openVillageShop(owner, { u: 19.6, v: 35.2 }, 'fishing-order')
  const tab = await settled(owner, (i) => window.__ff2world!.bagTabOnPage(i), 1)
  await owner.mouse.click(tab.x, tab.y)
  await owner.waitForFunction(() => window.__ff2world!.bagItem(3) === 'isca-boa')
  const bait = await settled(owner, (i) => window.__ff2world!.bagCellOnPage(i), 3)
  await owner.mouse.click(bait.x, bait.y)
  const plus = await settled(owner, () => window.__ff2world!.bagQuantityOnPage('plus'), 0)
  await owner.mouse.click(plus.x, plus.y)
  expect(await owner.evaluate(() => window.__ff2world!.bagQuantity())).toBe(2)
  await pressShopAction(owner)
  await owner.waitForFunction(() => window.__ff2world!.reis() === 0)
  expect(await owner.evaluate(() => window.__ff2world!.bagStackCount(3))).toBe(0)
  await owner.keyboard.press('Escape')
  await owner.waitForFunction(() => !window.__ff2world!.bagCellOnPage(0))
  await goThroughGate(owner, [39, 51], [39.5, 53.5])
  await sceneIs(owner, 'trail')
  await owner.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  expect(await setClockOffset(owner, night + HOURS_TO_THE_MAIL * HOUR_MS)).toBe(200)
  const home = await trailDoor(owner, gateDoorOf(`Sitio Anzol ${tag}`))
  await goThroughGate(owner, home.near, home.door)
  await sceneIs(owner, 'farm')
  await owner.waitForFunction(() => window.__ff2?.ready === true)
  await owner.waitForFunction(() => window.__ff2!.mailbox().letterWaits)
  expect((await api(owner, () => window.__ff2!.player())).inventory.some((s) => s.itemId === 'isca-boa')).toBe(false)
  await walkTo(owner, ...BY_THE_MAILBOX)
  await cameraSettled(owner)
  await tapTile(owner, ...MAILBOX_TAP)
  await tapMailBubble(owner, 'read-letter')
  const claim = await settled(owner, () => window.__ff2!.claimOnPage(), 0)
  await owner.mouse.click(claim.x, claim.y)
  await owner.waitForFunction(
    () =>
      window.__ff2!.pendingCommands() === 0 && window.__ff2!.player().inventory.some((s) => s.itemId === 'isca-boa'),
  )
  const check = async () => {
    const player = await api(owner, () => window.__ff2!.player())
    expect(player.inventory.filter((s) => s.itemId === 'isca-boa')).toEqual([
      { itemId: 'isca-boa', quality: 0, qty: 2 },
    ])
    expect(player.reis).toBe(0)
  }
  await check()
  errors.push(...(await openGame(owner, 'debug&hora=')))
  await check()
  expect(errors).toEqual([])
})

test('dev: buy the Moedor recipe at Cida’s forge once and see Aprendida (#244)', async ({ newFarmer }) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer('Oficina' + tag, 'Sitio Oficina ' + tag)
  const errors = await openVillageByDay(owner, 'debug&nivel=22&reis=16000')
  await openVillageShop(owner, 'Dona Cida', 'forge')
  const recipes = await settled(owner, (i) => window.__ff2world!.bagTabOnPage(i), 3)
  await owner.mouse.click(recipes.x, recipes.y)
  await owner.waitForFunction(() => window.__ff2world!.bagItem(0) === 'moedor')
  expect(await owner.evaluate(() => window.__ff2world!.bagActionLabel())).toBe('Comprar')
  await pressShopAction(owner)
  await owner.waitForFunction(() => window.__ff2world!.bagActionLabel() === 'Aprendida')
  expect(await owner.evaluate(() => window.__ff2world!.reis())).toBe(8000)
  expect(errors).toEqual([])
})

test('dev: Cida upgrades the can, smelts a chosen quantity and takes a hoe order at her board', async ({
  newFarmer,
}) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer(`Metal${tag}`, `Sitio Ferro ${tag}`)
  const errors = await openVillageByDay(
    owner,
    `debug&nivel=9&reis=${1000 + 1500 + smeltPrice('minerio-cobre', 2)}&bolsa=barra-cobre:6,minerio-cobre:7`,
  )
  await openVillageShop(owner, 'Dona Cida', 'forge')
  expect(await owner.evaluate(() => window.__ff2world!.bagItem(0))).toBe('ferramenta-regador-bronze')
  await pressShopAction(owner)
  await owner.waitForFunction(() => window.__ff2world!.bagItem(0) === 'ferramenta-regador-prata')
  expect(await owner.evaluate(() => window.__ff2world!.reis())).toBe(1500 + smeltPrice('minerio-cobre', 2))
  const smelt = await settled(owner, (i) => window.__ff2world!.bagTabOnPage(i), 1)
  await owner.mouse.click(smelt.x, smelt.y)
  await owner.waitForFunction(() => window.__ff2world!.bagQuantity() === 3)
  const minus = await settled(owner, () => window.__ff2world!.bagQuantityOnPage('minus'), 0)
  await owner.mouse.click(minus.x, minus.y)
  await pressShopAction(owner)
  await owner.waitForFunction(() => window.__ff2world!.bagStackCount(0) === 3)
  expect(await owner.evaluate(() => window.__ff2world!.bagQuantity())).toBe(1)
  // Dona Cida's fee left with the ore.
  expect(await owner.evaluate(() => window.__ff2world!.reis())).toBe(1500)
  await owner.keyboard.press('Escape')
  await owner.waitForFunction(() => !window.__ff2world!.bagCellOnPage(0))
  // The board at the forge door in maps/vila.tmj.
  await openVillageShop(owner, { u: 37.6, v: 24.2 }, 'forge-order')
  const hoe = await settled(owner, (i) => window.__ff2world!.bagCellOnPage(i), 1)
  await owner.mouse.click(hoe.x, hoe.y)
  await pressShopAction(owner)
  await owner.waitForFunction(() => window.__ff2world!.reis() === 0)
  expect(errors).toEqual([])
})

test('dev: Tia Lurdinha tells her tale when asked and trades in silence', async ({ newFarmer }) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer(`Couve${tag}`, `Sitio Couve ${tag}`)
  const errors = await openVillageByDay(owner, 'debug&nivel=1&reis=100&bolsa=rabanete:9')
  const { seedPrice } = CROPS.find((crop) => crop.id === 'rabanete')!
  const reis = (amount: number) => owner.waitForFunction((expected) => window.__ff2world!.reis() === expected, amount)
  const speaking = () => owner.evaluate(() => window.__ff2world!.npcLine())
  await openVillageShop(owner, VILLAGE_NPCS.lurdinha.name, 'stall-sell')
  expect(await owner.evaluate(() => window.__ff2world!.bagItem(0))).toBe('rabanete')
  // A sale starts at the whole stack.
  await pressShopAction(owner)
  const purse = 100 + 9 * stallUnitPrice({ itemId: 'rabanete', quality: 0 })
  await reis(purse)
  expect(await speaking()).toBeNull()
  // The tab opens at once, the coins of the sale still flying.
  const buying = await settled(owner, (i) => window.__ff2world!.bagTabOnPage(i), 0)
  await owner.mouse.click(buying.x, buying.y)
  // The first slot is now a seed. Ready feed belongs to Patricia.
  await owner.waitForFunction(() => window.__ff2world!.bagItem(0) === 'semente-rabanete')
  const seed = await settled(owner, (i) => window.__ff2world!.bagCellOnPage(i), 0)
  await owner.mouse.click(seed.x, seed.y)
  await pressShopAction(owner)
  await reis(purse - seedPrice)
  expect(await speaking()).toBeNull()
  await owner.keyboard.press('Escape')
  await owner.waitForFunction(() => window.__ff2world!.bagActionOnPage() === null)
  await tapNpc(owner, VILLAGE_NPCS.lurdinha.name, 'talk')
  const spoken = await owner.waitForFunction(() => window.__ff2world!.npcLine())
  expect(await spoken.jsonValue()).toEqual({
    npc: 'lurdinha',
    line: NPC_LINES.lurdinha[0]!.replace('{sobrinho}', 'sobrinha'),
  })
  expect(errors).toEqual([])
})

test('dev: Tio Cedinho sells a flower bed on the Decoração tab and it appears in the Bolsa (#280)', async ({
  newFarmer,
}) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer(`Flores${tag}`, `Sitio Flor ${tag}`)
  const errors = await openVillageByDay(owner, 'debug&nivel=2&reis=50&bolsa=lenha:2')
  await openVillageShop(owner, 'Tio Cedinho', 'repairs')
  const tab = await (await owner.waitForFunction(() => window.__ff2world!.decorationOnPage('tab'))).jsonValue()
  await owner.mouse.click(tab!.x, tab!.y)
  await owner.waitForFunction(() => window.__ff2world!.decorationOnPage('buy'))
  const buy = await stillOnPage(owner, () => owner.evaluate(() => window.__ff2world!.decorationOnPage('buy')!))
  await owner.mouse.click(buy.x, buy.y)
  await owner.waitForFunction(() => window.__ff2world!.reis() === 30)
  const bag = await owner.evaluate(() => window.__ff2world!.bagButtonOnPage()!)
  await owner.mouse.click(bag.x, bag.y)
  await settled(owner, (i) => window.__ff2world!.bagCellOnPage(i), 0)
  expect(await owner.evaluate(() => window.__ff2world!.bagTabOnPage(1))).toBeNull()
  const items = await owner.evaluate(
    (length) => Array.from({ length }, (_, i) => window.__ff2world!.bagItem(i)),
    INVENTORY.bagSlots,
  )
  expect(items).toContain('lenha')
  expect(items).toContain('canteiro-de-margaridas')
  expect(errors).toEqual([])
})

test("dev: Tio Cedinho charges for the doghouse's repair and delivers it at home with a seal (#273, #274)", async ({
  newFarmer,
}) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer(`Obra${tag}`, `Sitio Obra ${tag}`)
  const errors = await openVillageByDay(
    owner,
    `debug&nivel=${CASINHA.nivel}&reis=${CARPENTRY_REIS}&bolsa=lenha:${CASINHA.wood}`,
  )
  await openVillageShop(owner, 'Tio Cedinho', 'repairs')
  // The level 7 weather station precedes the doghouse at level 8.
  const doghouse = await settled(owner, (i) => window.__ff2world!.bagCellOnPage(i), 1)
  await owner.mouse.click(doghouse.x, doghouse.y)
  await owner.waitForFunction(() => window.__ff2world!.repairButtonOnPage('casinha') !== null)
  const plank = await stillOnPage(owner, () => owner.evaluate(() => window.__ff2world!.repairButtonOnPage('casinha')!))
  await owner.mouse.click(plank.x, plank.y)

  // The server takes the job: the price and the wood leave, one build runs, and Tio says one of his lines.
  await owner.waitForFunction((reis) => window.__ff2world!.reis() === reis, CARPENTRY_REIS - CASINHA.reis)
  const spoken = await owner.waitForFunction(() => window.__ff2world!.npcLine())
  const line = (await spoken.jsonValue())!
  expect(line.npc).toBe('cedinho')
  const said = (taken: string) => NEPHEW_WORDS.some((word) => taken.replace('{sobrinho}', word) === line.line)
  expect(CARPENTRY_LINES.taken.some(said)).toBe(true)
  // Once he has said it he walks off to the farm: this player no longer finds him in the village.
  await owner.waitForFunction(
    (words) => window.__ff2entry!.texts().some((text) => text.endsWith(words)),
    lastWordOf(line.line),
  )
  const box = await dialogOnPage(owner)
  await owner.mouse.click(box.x, box.y)
  await owner.waitForFunction(() => window.__ff2world!.npcLine() === null)
  await owner.waitForFunction(() => !window.__ff2world!.npcs().some(({ name }) => name === 'Tio Cedinho'))
  await cameraSettled(owner)

  // A friend visits the farm while the owner is still at the carpentry. Tap the broken doghouse (#447).
  const visitor = await newFarmer(`Ajuda${tag}`, `Sitio Ajuda ${tag}`)
  await befriend(visitor, owner, `Obra${tag}`, `Ajuda${tag}`)
  await visitor.setViewportSize({ width: 405, height: 720 })
  const visitorErrors = await openGame(visitor, `debug&visitar=Sitio%20Obra%20${tag}`)
  await visitor.waitForFunction(() => window.__ff2!.mapIn() && !window.__ff2!.isWalking())
  await visitor.waitForFunction(() => window.__ff2!.hasFrame('andaime_2x2'))
  expect(await visitor.evaluate(() => window.__ff2!.guardDogTile())).toBeNull()
  expect(await visitor.evaluate(() => window.__ff2!.hasFrame('casinha-cachorro_quebrada'))).toBe(true)
  await walkTo(visitor, 10.5, 16.5)
  await cameraSettled(visitor)
  await tapTile(visitor, 8.6, 14.8)
  await visitor.waitForFunction(() => window.__ff2!.bubbleOptions().some((option) => option.action === 'repair-info'))
  const obra = await stillOnPage(visitor, () => bubbleOf(visitor, 'repair-info'))
  await visitor.mouse.click(obra.x, obra.y)
  await visitor.waitForFunction((name) => window.__ff2!.noticeText()?.includes(name + ' ajudou na obra'), `Ajuda${tag}`)
  // Return while the job is pending. The visitor keeps the farm ticking, so moving the clock first
  // can finish the repair before the return hook validates the order.
  await owner.goto('about:blank')
  expect((await owner.request.post('/api/e2e/return-from-carpentry')).status()).toBe(204)
  expect(await setClockOffset(owner, offsetToBrazilHour(MIDDAY_HOUR))).toBe(200)
  const homeErrors = await openGame(owner, startingAt(10.5, 16.5))
  await owner.waitForFunction(() => window.__ff2entry!.texts().includes('Casinha consertada\nchegou o cachorro'))
  for (const player of [owner, visitor]) {
    await player.waitForFunction(
      () =>
        window.__ff2?.hasFrame('casinha-cachorro') &&
        !window.__ff2.hasFrame('andaime_2x2') &&
        window.__ff2.guardDogTile() !== null,
    )
  }
  await owner.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  expect(homeErrors).toEqual([])
  expect(visitorErrors).toEqual([])
  expect(errors).toEqual([])
})

test('dev: Tio Cedinho shows the farm to choose where the coop goes, charges on the check and sets off (12-31)', async ({
  newFarmer,
}) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer(`Gal${tag}`, `Sitio Gal ${tag}`)
  const { nivel, reis, materials } = PLACED_BUILDS[BUILD_ID.coop4]
  const query = `debug&nivel=${nivel}&reis=${reis}&bolsa=lenha:${materials.lenha},pedra:${materials.pedra}`
  const errors = await openVillageByDay(owner, query)
  const start = await api(owner, () => window.__ff2world!.position())
  const preview = () => owner.evaluate(() => window.__ff2world!.placePreview())
  const press = async (button: 'ok' | 'cancel') => {
    const at = await stillOnPage(owner, async () => (await preview())![button])
    await owner.mouse.click(at.x, at.y)
  }
  const askForCoop = async () => {
    await openVillageShop(owner, 'Tio Cedinho', 'repairs')
    const index = await owner.evaluate(() => {
      const { bagItem } = window.__ff2world!
      return Array.from({ length: 15 }, (_, i) => bagItem(i)).indexOf('desbloqueio-galinheiro')
    })
    const cell = await settled(owner, (i) => window.__ff2world!.bagCellOnPage(i), index)
    await owner.mouse.click(cell.x, cell.y)
    await pressShopAction(owner)
    await expect.poll(preview).toMatchObject({ refusal: null })
  }

  // The X gives up: the village is back and nothing was paid.
  await askForCoop()
  await press('cancel')
  await expect.poll(preview).toBeNull()
  await owner.waitForFunction(() => window.__ff2world!.bagButtonOnPage())
  expect(await api(owner, () => window.__ff2world!.reis())).toBe(reis)
  await walkTo(owner, start.u, start.v)

  await askForCoop()
  await press('ok')
  const spoken = await owner.waitForFunction(() => window.__ff2world!.npcLine())
  const { npc, line } = (await spoken.jsonValue())!
  expect(npc).toBe('cedinho')
  expect(await api(owner, () => window.__ff2world!.reis())).toBe(0)
  await owner.waitForFunction(
    (words) => window.__ff2entry!.texts().some((text) => text.endsWith(words)),
    lastWordOf(line),
  )
  const box = await dialogOnPage(owner)
  await owner.mouse.click(box.x, box.y)
  await owner.waitForFunction(() => window.__ff2world!.npcLine() === null)
  await owner.waitForFunction(() => !window.__ff2world!.npcs().some(({ name }) => name === 'Tio Cedinho'))
  expect(errors).toEqual([])
})

test('dev: village fair sells this week’s decoration (#281)', async ({ newFarmer }) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer('Feira' + tag, 'Sitio Feira ' + tag)
  const piece = fairPieceOf(Date.now() + offsetToBrazilHour(VILLAGE_HOUR))
  const errors = await openVillageByDay(owner, 'debug&nivel=12&reis=4500')
  await walkTo(owner, 28.5, 29.5)
  await cameraSettled(owner)
  const at = await owner.evaluate(() => window.__ff2world!.tileToPage(28.5, 27.6))
  // Tap the striped awning above Lurdinha’s counter.
  await owner.mouse.click(at.x, at.y - 80)
  await owner.waitForFunction(() => window.__ff2world!.bubbleActions().includes('fair'))
  expect(await owner.evaluate(() => window.__ff2world!.bubbleActions())).toEqual(['walk', 'fair'])
  await owner.mouse.click(at.x, at.y)
  await owner.waitForFunction(() => window.__ff2world!.bubbleActions().length === 0)
  await owner.mouse.click(at.x, at.y - 80)
  await chooseVillageAction(owner, 'fair')
  await owner.waitForFunction((id) => window.__ff2world!.bagItem(0) === id, piece.id)
  await pressShopAction(owner)
  await owner.waitForFunction((amount) => window.__ff2world!.reis() === amount, 4500 - piece.reis)
  const bag = await owner.evaluate(() => window.__ff2world!.bagButtonOnPage()!)
  await owner.mouse.click(bag.x, bag.y)
  await owner.waitForFunction(
    (id) => window.__ff2world!.bagItem(0) !== id && window.__ff2world!.bagCellOnPage(0) !== null,
    piece.id,
  )
  const items = await owner.evaluate(
    (n) => Array.from({ length: n }, (_, i) => window.__ff2world!.bagItem(i)),
    INVENTORY.bagSlots,
  )
  expect(items).toContain(piece.id)
  expect(errors).toEqual([])
})

/** A board of the Brejo by three finds, and where their pictures stand (client world/brejo/Habitat `plantSites`). */
const MARSH_BOARD = { u: 4, v: 5 } as const
const MARSH_FINDS = [
  [5.97, 5.88],
  [1.22, 5.72],
  [1.21, 2.04],
] as const
const LOW_TIDE_HOUR = 13
/** The larvae `/api/e2e/brejo` starts the Bolsa with. */
const LARVAE_AT_FIRST = 8

test('dev: in the Brejo, three finds told in a row are all picked, as on every map with things to clear', async ({
  newFarmer,
}) => {
  const tag = unique()
  const page = await newFarmer('Brejo' + tag, 'Sitio Brejo ' + tag)
  const offsetMs = offsetToBrazilHour(LOW_TIDE_HOUR)
  expect(await setClockOffset(page, offsetMs)).toBe(200)
  const board = { ...MARSH_BOARD, enteredAtMs: Date.now() + offsetMs }
  expect((await page.request.post('/api/e2e/brejo', { data: { board } })).status()).toBe(204)
  const errors = await openMap(page, 'brejo')
  await readyAfterWalk(page)
  // He is still on his way to the first when he is told of the others: no order calls another off.
  await chooseOnEach(
    page,
    MARSH_FINDS.map(([u, v]) => [BREJO_PAD + u, BREJO_PAD + v] as const),
    'gather',
  )
  await choresDone(page)
  const bag = await page.evaluate(() => window.__ff2world!.bagButtonOnPage()!)
  await page.mouse.click(bag.x, bag.y)
  await page.waitForFunction(() => window.__ff2world!.bagStackCount(0) !== null)
  const held = await page.evaluate(
    (slots) =>
      Object.fromEntries(
        Array.from({ length: slots }, (_, i) => [window.__ff2world!.bagItem(i), window.__ff2world!.bagStackCount(i)]),
      ),
    INVENTORY.bagSlots,
  )
  expect(held).toMatchObject({ aguape: 1, argila: 1, larvas: LARVAE_AT_FIRST + BREJO_LARVAE_QTY })
  expect(errors).toEqual([])
})
