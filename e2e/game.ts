import { expect, type Page } from '@playwright/test'

/**
 * The Brasília hour every check plays at (debug builds read `?hora=`): plain midday, so a run never depends on the
 * wall clock, and the night light map (two full-screen blends, slow in CI's software WebGL) stays off. The light
 * itself is checked at night by lighting.spec.ts.
 */
export const E2E_HOUR = 'hora=12'

/** How a catch ends: its size with one decimal, or none when it is whole ("14,7 cm", "15 cm"). */
export const FISH_SIZE = /, \d+(,[1-9])? cm$/

/** Opens the game with its debug API at E2E_HOUR (unless the query names an hour) and waits until the farm is ready. */
export async function openGame(page: Page, query = 'debug'): Promise<string[]> {
  const errors = await loadGame(page, query)
  await page.waitForFunction(() => window.__ff2?.ready === true)
  return errors
}

/** Start from the saved location at the village gate, without replaying the farm/trail journey in unrelated checks. */
export async function openVillage(page: Page, query = 'debug'): Promise<string[]> {
  const seed = await page.request.post('/api/e2e/village')
  expect(seed.status()).toBe(204)
  return openMap(page, 'village', query)
}

/** Opens the game on whatever map the farmer's saved place is on. */
export async function openMap(page: Page, scene: string, query = 'debug'): Promise<string[]> {
  const errors = await loadGame(page, query)
  await sceneIs(page, scene)
  return errors
}

async function loadGame(page: Page, query: string): Promise<string[]> {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`/?${query.includes('hora=') ? query : `${query}&${E2E_HOUR}`}`)
  return errors
}

/**
 * The query that opens the game with the farmer already standing on a ground point of their farm (dev-login builds,
 * `?inicio=`): a check starts where it plays instead of walking there first (Lucas, 2026-12-11).
 */
export const startingAt = (u: number, v: number) => `debug&inicio=${u},${v}`

export const position = (page: Page) => page.evaluate(() => window.__ff2!.position())

/**
 * Walks to a ground point by the tap-to-walk path and waits until the character stops. A walk is judged by its
 * progress, never by a stopwatch: on a slow runner it takes longer but still moves every frame. It fails only when the
 * farmer stands still for STUCK_FRAMES frames in a row while still walking (blocked, or the server holding them).
 */
export async function walkTo(page: Page, u: number, v: number): Promise<{ u: number; v: number }> {
  const started = await page.evaluate(([tu, tv]) => window.__ff2world!.walkTo(tu!, tv!), [u, v])
  if (!started) throw new Error(`no path to ${u}, ${v}`)
  const stuck = await page.evaluate(
    (stuckFrames) =>
      new Promise<{ u: number; v: number } | null>((resolve) => {
        const world = window.__ff2world!
        let last = world.position()
        let still = 0
        const look = () => {
          if (!world.isWalking()) return resolve(null)
          const now = world.position()
          still = now.u === last.u && now.v === last.v ? still + 1 : 0
          last = now
          if (still >= stuckFrames) return resolve(now)
          requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      }),
    STUCK_FRAMES,
  )
  if (stuck) throw new Error(`walk to ${u}, ${v} stuck at ${JSON.stringify(stuck)}`)
  return page.evaluate(() => window.__ff2world!.position())
}

/** Frames a walking farmer may stand still before the walk counts as stuck (about 2 s at 60 fps). */
const STUCK_FRAMES = 120
/** Frames the camera must hold its place to count as settled (its glide moves it by whole pixels, see PixelCamera). */
const STILL_FRAMES = 10

/** Waits until the page has drawn this many frames. */
export const frames = (page: Page, count: number) =>
  page.evaluate(
    (left) =>
      new Promise<void>((resolve) => {
        const tick = () => (--left <= 0 ? resolve() : requestAnimationFrame(tick))
        requestAnimationFrame(tick)
      }),
    count,
  )

/** A point on the page once it holds still for STILL_FRAMES frames (a pop or a slide is done), counted in frames. */
export async function stillOnPage(page: Page, read: () => Promise<{ x: number; y: number }>) {
  let last = await read()
  for (;;) {
    await frames(page, STILL_FRAMES)
    const now = await read()
    if (now.x === last.x && now.y === last.y) return now
    last = now
  }
}

/** The middle of the one speech box on screen, on the page. */
export async function dialogOnPage(page: Page): Promise<{ x: number; y: number }> {
  const { dialogs, screen } = await page.evaluate(() => window.__ff2entry!.layout())
  expect(dialogs).toHaveLength(1)
  const box = dialogs[0]!
  const canvas = (await page.locator('canvas').boundingBox())!
  return {
    x: canvas.x + ((box.x + box.width / 2) * canvas.width) / screen.width,
    y: canvas.y + ((box.y + box.height / 2) * canvas.height) / screen.height,
  }
}

/**
 * Waits until the camera stops moving: it glides after the farmer a share of the way each frame, so how long that
 * takes in ms depends on the frame rate. Counted in frames it is the same on any machine.
 */
export const cameraSettled = (page: Page) =>
  page.evaluate(
    (stillFrames) =>
      new Promise<void>((resolve) => {
        const probe = () => JSON.stringify(window.__ff2world!.tileToPage(0, 0))
        let last = probe()
        let still = 0
        const look = () => {
          const now = probe()
          still = now === last ? still + 1 : 0
          last = now
          if (still >= stillFrames) return resolve()
          requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      }),
    STILL_FRAMES,
  )

const DRAG_STEPS = 8

export const api = <T>(page: Page, call: () => T) => page.evaluate(call)
/** Where a bag cell or tab is once the panel stopped rising. */
export const settled = async (page: Page, find: (index: number) => { x: number; y: number } | null, index: number) => {
  const handle = await page.waitForFunction(find, index)
  return (await handle.jsonValue())!
}
export const tileOnPage = (page: Page, u: number, v: number) =>
  page.evaluate(([tu, tv]) => window.__ff2!.tileToPage(tu!, tv!), [u, v])
export const waitForWorkDone = (page: Page) => page.waitForFunction(() => window.__ff2!.pendingWork() === 0)

export async function bubbleOf(page: Page, action: string, seedId?: string) {
  const options = await api(page, () => window.__ff2!.bubbleOptions())
  const index = options.findIndex((o) => o.action === action && (seedId === undefined || o.seedId === seedId))
  if (index < 0) throw new Error(`no bubble for ${action} ${seedId ?? ''}: ${JSON.stringify(options)}`)
  return (await api(page, () => window.__ff2!.bubblesOnPage()))[index]!
}

export async function tapTile(page: Page, u: number, v: number) {
  const point = await tileOnPage(page, u, v)
  await page.mouse.click(point.x, point.y)
}

/** Opens a plot's bubbles, then the seed arc, then drags from a seed over the cells. */
export async function plantByDrag(
  page: Page,
  seedId: string,
  cells: readonly [number, number][],
  { frozen = false }: { frozen?: boolean } = {},
) {
  await tapTile(page, cells[0]![0], cells[0]![1])
  const plant = await bubbleOf(page, 'plant')
  await page.mouse.click(plant.x, plant.y)
  const seed = await bubbleOf(page, 'plant', seedId)
  // Frozen, FarmScene skips its simulation step during the drag, so the farmer cannot work (and unmark) a cell before
  // the last one is marked: the tag then shows the whole stroke however slow the machine. Pointer events still land.
  if (frozen) await freezeGame(page)
  try {
    await page.mouse.move(seed.x, seed.y)
    await page.mouse.down()
    for (const [u, v] of cells) {
      const point = await tileOnPage(page, u, v)
      await page.mouse.move(point.x, point.y, { steps: DRAG_STEPS })
    }
    const cost = await api(page, () => window.__ff2!.energyTagCost())
    await page.mouse.up()
    return cost
  } finally {
    if (frozen) await unfreezeGame(page)
  }
}

/** Holds FarmScene's simulation step still (no walking or work) while pointer and socket events keep running. */
export const freezeGame = (page: Page): Promise<void> => page.evaluate(() => window.__ff2!.setFrozen(true))
export const unfreezeGame = (page: Page): Promise<void> => page.evaluate(() => window.__ff2!.setFrozen(false))

/** Tests that also run on the phone project (playwright.config.ts): only touch and the upright layout need it. */
export const PHONE_TAG = '@phone'

/** Samples the farmer's animation every frame from now on, so a short work cycle is never missed by a slow runner. */
export const recordAnimations = (page: Page) =>
  page.evaluate(() => {
    const seen = new Set<string>()
    ;(window as unknown as { __animations: Set<string> }).__animations = seen
    const sample = () => {
      const key = window.__ff2!.animation()
      if (key) seen.add(key)
      requestAnimationFrame(sample)
    }
    sample()
  })
export const recordedAnimations = (page: Page) =>
  page.evaluate(() => [...(window as unknown as { __animations: Set<string> }).__animations])

/** Where a farm check stands to read the mail (clear of the broken bica, #272), and a point on the mailbox's sprite a little above its foot. */
export const BY_THE_MAILBOX = [15.5, 13.5] as const
export const MAILBOX_TAP = [14.3, 11.8] as const

/** Let the expanded mailbox arc take input before the one tap. A position can already be read in its first frame. */
export async function tapMailBubble(page: Page, action: 'read-letter' | 'open-gift') {
  const point = await stillOnPage(page, () => bubbleOf(page, action))
  await page.mouse.click(point.x, point.y)
}

/** Opens the waiting letter at the mailbox ("Ler"), folds it away with a tap and waits for the server to take the read. */
export async function readWaitingLetter(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__ff2!.mailbox().letterWaits)
  await tapTile(page, MAILBOX_TAP[0], MAILBOX_TAP[1])
  await page.waitForFunction(() => window.__ff2!.bubbleOptions().some((o) => o.action === 'read-letter'))
  await tapMailBubble(page, 'read-letter')
  await page.waitForFunction(() => window.__ff2!.mailbox().sheetOpen, undefined, { polling: 'raf' })
  await tapTile(page, BY_THE_MAILBOX[0], BY_THE_MAILBOX[1])
  await page.waitForFunction(() => !window.__ff2!.mailbox().letterWaits)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
}

/** The trail's road into the village (shared TRAIL_MAP); every farm's gate is `gateDoorOf(farm)`, the way home too. */
export const TRAIL_VILLAGE_DOOR = 'vila'

export const sceneIs = (page: Page, key: string) =>
  page.waitForFunction((wanted) => window.__ff2world?.scene() === wanted, key)

/** A door of the trail (#337, built at run time from everyone's gates): its middle and a step inside the trail. */
export async function trailDoor(page: Page, name: string): Promise<{ near: number[]; door: number[] }> {
  const doors = await page.evaluate(() => window.__ff2world!.trailDoors())
  const door = doors.find((candidate) => candidate.name === name)!
  // Gates stand on the fence line north of the lane; the village road ends south of it.
  const inside = name === TRAIL_VILLAGE_DOOR ? -1.5 : 1.5
  return { near: [door.u, door.v + inside], door: [door.u, door.v] }
}

/** For walks ending on the farmer, wait for the actual camera position, not extra frames after it stops. */
export const readyAfterWalk = (page: Page) => page.waitForFunction(() => window.__ff2world!.readyAfterWalk())

/** Walks beside a gate (on whichever map plays), taps its door and chooses "Ir" or "Visitar". */
export async function goThroughGate(
  page: Page,
  near: readonly number[],
  door: readonly number[],
  action: 'travel' | 'visit' = 'travel',
): Promise<void> {
  await walkTo(page, near[0]!, near[1]!)
  await readyAfterWalk(page)
  const at = await page.evaluate(([u, v]) => window.__ff2world!.tileToPage(u!, v!), [door[0]!, door[1]!])
  await page.mouse.click(at.x, at.y)
  // ActionBubbles.springIn scales each live hit area around its fixed centre from the first frame.
  const { actions, bubble } = await page.evaluate(() => ({
    actions: window.__ff2world!.bubbleActions(),
    bubble: window.__ff2world!.bubblesOnPage()[1]!,
  }))
  expect(actions).toEqual(['walk', action])
  await page.mouse.click(bubble.x, bubble.y)
}

/** Taps the name plaque over a trail's gate, which opens the gate's own bubbles, and goes in to visit. */
export async function visitByPlaque(page: Page, near: readonly number[], doorName: string): Promise<void> {
  await walkTo(page, near[0]!, near[1]!)
  await readyAfterWalk(page)
  const plaque = await page.waitForFunction(
    (name) => window.__ff2world!.gatePlaquesOnPage().find((shown) => shown.name === name),
    doorName,
  )
  const { x, y } = (await plaque.jsonValue())!
  await page.mouse.click(x, y)
  // The view may glide to the gate before its bubbles open.
  await page.waitForFunction(() => window.__ff2world!.bubbleActions().length > 0)
  const { actions, bubble } = await page.evaluate(() => ({
    actions: window.__ff2world!.bubbleActions(),
    bubble: window.__ff2world!.bubblesOnPage()[1]!,
  }))
  expect(actions).toEqual(['walk', 'visit'])
  await page.mouse.click(bubble.x, bubble.y)
}

/** Inspect the first visible arrival frame, before any other interaction or biome crossing. */
export async function expectArrival(page: Page, label: string, style: string): Promise<void> {
  const signs = await page.waitForFunction(() => {
    const active = window.__ff2world?.placeSigns()
    return active?.length ? active : null
  })
  expect(await signs.jsonValue()).toEqual([{ label, style, weather: undefined }])
}

/**
 * Taps each thing on the map and chooses the action in its bubbles, as fast as a finger goes: the farmer is still at the
 * first when the last is told, and the view stays where it was.
 */
export async function chooseOnEach(
  page: Page,
  things: readonly (readonly [number, number])[],
  action: string,
): Promise<void> {
  const points = []
  for (const thing of things)
    points.push(await stillOnPage(page, () => page.evaluate(([u, v]) => window.__ff2world!.tileToPage(u, v), thing)))
  for (const point of points) {
    await page.mouse.click(point.x, point.y)
    await chooseAction(page, action)
  }
}

/** Taps an action among the bubbles, once it shows there. */
export async function chooseAction(page: Page, action: string): Promise<void> {
  await page.waitForFunction((key) => window.__ff2world!.bubbleActions().includes(key), action)
  const bubble = await page.evaluate((key) => {
    const world = window.__ff2world!
    return world.bubblesOnPage()[world.bubbleActions().indexOf(key)]!
  }, action)
  await page.mouse.click(bubble.x, bubble.y)
}

/** The farmer is done with everything he was told. */
export const choresDone = (page: Page) => page.waitForFunction(() => window.__ff2world!.chores().length === 0)
