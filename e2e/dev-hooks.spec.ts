import { ANA_TIPS, brazilClock, CARPENTRY_LINES, DEV_CLOCK_PATH, GARDEN_STEPS, isNightHour, REPAIRS } from '@ff2/shared'
import { expect, type Page } from '@playwright/test'
import {
  api,
  bubbleOf,
  cameraSettled,
  goThroughGate,
  openGame,
  plantByDrag,
  sceneIs,
  settled,
  startingAt,
  stillOnPage,
  tapTile,
  tileOnPage,
  trailDoor,
  TRAIL_VILLAGE_DOOR,
  waitForWorkDone,
  walkTo,
} from './game'
import { befriend, test } from './online'

const HOUR_MS = 3_600_000
const BRAZIL_UTC_OFFSET_MS = -3 * HOUR_MS
const DAY_MS = 24 * HOUR_MS
const NIGHT_HOUR = 22
const MIDDAY_HOUR = 12
const NIGHT_AMBIENT = '#3e4f8e'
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
/** The farm gate (maps/farm.tmj door "porteira"). */
const FARM_GATE = { near: [12, 33], door: [12, 35.5] } as const
/** A morning hour, when Ana and Tio Cedinho stand at their posts (the village opens 05-19 Brasília). */
const VILLAGE_HOUR = 10
/** The doghouse's first level (#271); the player starts with a little more réis than it costs. */
const CASINHA = REPAIRS.casinha[0]!
const CARPENTRY_REIS = CASINHA.reis + 500
/** Tap a figure on its body, above the foot (CSS px). */
const ABOVE_FOOT_PX = 24
/** The village trip and Tio's walk: like the village spec, well past test.slow() on CI. */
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

async function setClockOffset(page: Page, offsetMs: number): Promise<number> {
  return page.evaluate(
    ([path, offset]) =>
      fetch(path as string, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offsetMs: offset }),
      }).then((response) => response.status),
    [DEV_CLOCK_PATH, offsetMs] as const,
  )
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
  const setOffset = (offsetMs: number) => setClockOffset(owner, offsetMs)
  // Jump to the hour the real clock is not at, so the jump is what the light shows.
  const nightNow = isNightHour(brazilClock(Date.now()).hour)
  try {
    expect(await setOffset(offsetToBrazilHour(nightNow ? MIDDAY_HOUR : NIGHT_HOUR))).toBe(200)
    // An empty `hora=` leaves the light to the game clock, which follows the server's.
    const errors = await openGame(owner, 'debug&hora=')
    await owner.waitForFunction(
      ([ambient, night]) => {
        const light = window.__ff2world?.lighting()
        return light !== undefined && (light.ambient === ambient) === night
      },
      [NIGHT_AMBIENT, !nightNow] as const,
    )
    expect(errors).toEqual([])
  } finally {
    await setOffset(NO_OFFSET)
  }
})

async function travelToVillage(owner: Page): Promise<void> {
  await goThroughGate(owner, FARM_GATE.near, FARM_GATE.door)
  await sceneIs(owner, 'trail')
  await owner.waitForFunction(() => window.__ff2world!.trailDoors().length > 0)
  const road = await trailDoor(owner, TRAIL_VILLAGE_DOOR)
  await goThroughGate(owner, road.near, road.door)
  await sceneIs(owner, 'village')
}

test('dev: Ana offers Dica alongside Conversar and says a fishing tip (#328)', async ({ newFarmer }) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer(`Lia${tag}`, `Sitio Lia ${tag}`)
  try {
    expect(await setClockOffset(owner, offsetToBrazilHour(VILLAGE_HOUR))).toBe(200)
    const errors = await openGame(owner, startingAt(FARM_GATE.near[0], FARM_GATE.near[1]))
    await travelToVillage(owner)
    const found = await owner.waitForFunction(() => window.__ff2world!.npcs().find((npc) => npc.name === 'Ana'))
    const ana = (await found.jsonValue())!
    await walkTo(owner, ana.u + 1.5, ana.v + 0.3)
    await cameraSettled(owner)
    const body = await owner.evaluate(([u, v]) => window.__ff2world!.tileToPage(u!, v!), [ana.u, ana.v])
    await owner.mouse.click(body.x, body.y - ABOVE_FOOT_PX)
    await owner.waitForFunction(() => window.__ff2world!.bubbleActions().includes('talk'))
    const actions = await owner.evaluate(() => window.__ff2world!.bubbleActions())
    expect(actions).toContain('tip')
    const tip = await stillOnPage(owner, () =>
      owner.evaluate((i) => window.__ff2world!.bubblesOnPage()[i]!, actions.indexOf('tip')),
    )
    await owner.mouse.click(tip.x, tip.y)
    const spoken = await owner.waitForFunction(() => window.__ff2world!.npcLine())
    expect(await spoken.jsonValue()).toEqual({ npc: 'ana', line: ANA_TIPS[0] })
    expect(errors).toEqual([])
  } finally {
    await setClockOffset(owner, NO_OFFSET)
  }
})

test("dev: Tio Cedinho's tour walks a new farmer from sowing to the first sale, once (#137)", async ({ newFarmer }) => {
  const tag = unique()
  const owner = await newFarmer(`Tour${tag}`, `Sitio Tour ${tag}`)
  const query = `${startingAt(21.5, 21.5)}&tour`
  const errors = await openGame(owner, query)
  try {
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
    errors.push(...(await openGame(owner, query)))
    await tourAt(owner, null, 'crescer')
    await owner.waitForFunction(([u, v]) => window.__ff2!.tile(u!, v!)?.ripe === true, [PLOT.u, PLOT.v])
    const plot = await tileOnPage(owner, PLOT_TAP.u, PLOT_TAP.v)
    await owner.mouse.dblclick(plot.x, plot.y)
    // Step 3: put the harvest in the shipping box; the first item in ends the tour.
    await tourAt(owner, 'vender')
    errors.push(...(await openGame(owner, startingAt(BY_THE_BOX.u, BY_THE_BOX.v) + '&tour')))
    await tourAt(owner, 'vender')
    await tapTile(owner, SHIPPING_BOX_TAP.u, SHIPPING_BOX_TAP.v)
    const ship = await bubbleOf(owner, 'ship')
    await owner.mouse.click(ship.x, ship.y)
    const radish = await settled(owner, (i) => window.__ff2!.bagCellOnPage(i), 0)
    await owner.mouse.click(radish.x, radish.y)
    await owner.waitForFunction(() => window.__ff2!.player().tourStep === 'fim')
    await owner.waitForFunction(() => window.__ff2!.pendingCommands() === 0)

    // Done is done: the game opened again shows no tour.
    errors.push(...(await openGame(owner, query)))
    await tourAt(owner, null)
    expect(errors).toEqual([])
  } finally {
    await setClockOffset(owner, NO_OFFSET)
  }
})

test("dev: Tio Cedinho takes the doghouse's repair at his carpentry: the réis and wood leave and he says so (#273)", async ({
  newFarmer,
}) => {
  test.setTimeout(VILLAGE_TEST_TIMEOUT_MS)
  const tag = unique()
  const owner = await newFarmer(`Obra${tag}`, `Sitio Obra ${tag}`)
  try {
    expect(await setClockOffset(owner, offsetToBrazilHour(VILLAGE_HOUR))).toBe(200)
    const errors = await openGame(
      owner,
      `${startingAt(FARM_GATE.near[0], FARM_GATE.near[1])}&nivel=${CASINHA.nivel}&reis=${CARPENTRY_REIS}&bolsa=lenha:${CASINHA.wood}`,
    )
    await travelToVillage(owner)
    await owner.waitForFunction(() => window.__ff2world!.npcs().some((npc) => npc.name === 'Tio Cedinho'))

    // Beside Tio, a tap on him offers Consertos; the carpentry sheet opens on the doghouse.
    const tio = (await owner.evaluate(() => window.__ff2world!.npcs())).find((npc) => npc.name === 'Tio Cedinho')!
    await walkTo(owner, tio.u + 1, tio.v + 1)
    await cameraSettled(owner)
    const body = await owner.evaluate(([u, v]) => window.__ff2world!.tileToPage(u!, v!), [tio.u, tio.v])
    await owner.mouse.click(body.x, body.y - ABOVE_FOOT_PX)
    await owner.waitForFunction(() => window.__ff2world!.bubbleActions().includes('repairs'))
    const index = (await owner.evaluate(() => window.__ff2world!.bubbleActions())).indexOf('repairs')
    const repairs = await stillOnPage(owner, () => owner.evaluate((i) => window.__ff2world!.bubblesOnPage()[i]!, index))
    await owner.mouse.click(repairs.x, repairs.y)
    await owner.waitForFunction(() => window.__ff2world!.repairButtonOnPage('casinha') !== null)
    const plank = await stillOnPage(owner, () =>
      owner.evaluate(() => window.__ff2world!.repairButtonOnPage('casinha')!),
    )
    await owner.mouse.click(plank.x, plank.y)

    // The server takes the job: the price and the wood leave, one build runs, and Tio says one of his lines.
    await owner.waitForFunction((reis) => window.__ff2world!.reis() === reis, CARPENTRY_REIS - CASINHA.reis)
    const spoken = await owner.waitForFunction(() => window.__ff2world!.npcLine())
    const line = (await spoken.jsonValue())!
    expect(line.npc).toBe('cedinho')
    const said = (taken: string) => NEPHEW_WORDS.some((word) => taken.replace('{sobrinho}', word) === line.line)
    expect(CARPENTRY_LINES.taken.some(said)).toBe(true)

    // A friend visits the farm while the owner is still at the carpentry. Tap the broken doghouse (#447).
    const visitor = await newFarmer(`Ajuda${tag}`, `Sitio Ajuda ${tag}`)
    await befriend(visitor, owner, `Obra${tag}`, `Ajuda${tag}`)
    await visitor.setViewportSize({ width: 405, height: 720 })
    const visitorErrors = await openGame(visitor, `debug&visitar=Sitio%20Obra%20${tag}`)
    await visitor.waitForFunction(() => window.__ff2!.mapIn() && !window.__ff2!.isWalking())
    await walkTo(visitor, 10.5, 16.5)
    await cameraSettled(visitor)
    await tapTile(visitor, 8.6, 14.8)
    await visitor.waitForFunction(() => window.__ff2!.bubbleOptions().some((option) => option.action === 'repair-info'))
    const obra = await stillOnPage(visitor, () => bubbleOf(visitor, 'repair-info'))
    await visitor.mouse.click(obra.x, obra.y)
    await visitor.waitForFunction(
      (name) => window.__ff2!.noticeText()?.includes(name + ' ajudou na obra'),
      `Ajuda${tag}`,
    )
    expect(visitorErrors).toEqual([])
    expect(errors).toEqual([])
  } finally {
    await setClockOffset(owner, NO_OFFSET)
  }
})
