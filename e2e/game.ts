import { test, type Page } from '@playwright/test'

/** When each page started opening the game: its test began about then. */
const openedAt = new WeakMap<Page, number>()

/**
 * The Brasília hour every check plays at (debug builds read `?hora=`): plain midday, so a run never depends on the
 * wall clock, and the night light map (two full-screen blends, slow in CI's software WebGL) stays off. The light
 * itself is checked at night by lighting.spec.ts.
 */
export const E2E_HOUR = 'hora=12'

/** Opens the game with its debug API at E2E_HOUR (unless the query names an hour) and waits until the farm is ready. */
export async function openGame(page: Page, query = 'debug'): Promise<string[]> {
  openedAt.set(page, Date.now())
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`/?${query.includes('hora=') ? query : `${query}&${E2E_HOUR}`}`)
  await page.waitForFunction(() => window.__ff2?.ready === true)
  return errors
}

export const position = (page: Page) => page.evaluate(() => window.__ff2!.position())

/** Walks to a ground point by the tap-to-walk path and waits until the character stops. */
export async function walkTo(page: Page, u: number, v: number): Promise<{ u: number; v: number }> {
  const started = await page.evaluate(([tu, tv]) => window.__ff2!.walkTo(tu!, tv!), [u, v])
  if (!started) throw new Error(`no path to ${u}, ${v}`)
  const startedAt = Date.now()
  // Leaves the test time to say what the walk looked like if it does not end.
  const left = test.info().timeout - (Date.now() - (openedAt.get(page) ?? Date.now())) - SNAPSHOT_RESERVE_MS
  try {
    await page.waitForFunction(() => !window.__ff2!.isWalking(), null, { timeout: Math.min(WALK_TIMEOUT_MS, left) })
  } catch (error) {
    const snapshot = await walkSnapshot(page)
    throw new Error(`walk to ${u}, ${v} did not end after ${Date.now() - startedAt} ms: ${snapshot}`, { cause: error })
  }
  return position(page)
}

const WALK_TIMEOUT_MS = 20_000
/** How long apart the two looks of a walk that did not end are taken: moving slowly, or stuck. */
const SNAPSHOT_GAP_MS = 1_000
const SNAPSHOT_RESERVE_MS = 3_000

/** What a walk that did not end looked like: where the farmer was twice, a second apart, and the connection. */
async function walkSnapshot(page: Page): Promise<string> {
  const look = () =>
    page.evaluate(() => ({
      position: window.__ff2!.position(),
      walking: window.__ff2!.isWalking(),
      connection: window.__ff2!.connectionState(),
    }))
  const first = await look()
  await page.waitForTimeout(SNAPSHOT_GAP_MS)
  return JSON.stringify({ first, second: await look() })
}

const DRAG_STEPS = 8
/** pauseAt takes a time ahead of the page clock; this margin covers the round trip that read it. */
const PAUSE_AHEAD_MS = 500
const WORK_TIMEOUT_MS = 20_000

export const api = <T>(page: Page, call: () => T) => page.evaluate(call)
/** Where a bag cell or tab is once the panel stopped rising. */
export const settled = async (page: Page, find: (index: number) => { x: number; y: number } | null, index: number) => {
  const handle = await page.waitForFunction(find, index)
  return (await handle.jsonValue())!
}
export const tileOnPage = (page: Page, u: number, v: number) =>
  page.evaluate(([tu, tv]) => window.__ff2!.tileToPage(tu!, tv!), [u, v])
export const waitForWorkDone = (page: Page) =>
  page.waitForFunction(() => window.__ff2!.pendingWork() === 0, null, { timeout: WORK_TIMEOUT_MS })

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
  // Frozen, no frame runs during the drag, so the farmer cannot work (and unmark) a cell before the last one is
  // marked: the tag then shows the whole stroke however slow the machine. Pointer events still reach the game.
  if (frozen) await freezeGame(page)
  await page.mouse.move(seed.x, seed.y)
  await page.mouse.down()
  for (const [u, v] of cells) {
    const point = await tileOnPage(page, u, v)
    await page.mouse.move(point.x, point.y, { steps: DRAG_STEPS })
  }
  const cost = await api(page, () => window.__ff2!.energyTagCost())
  await page.mouse.up()
  if (frozen) await page.clock.resume()
  return cost
}

/** Stops the page clock (frames, timers); needs page.clock.install() before openGame. page.clock.resume() goes on. */
export async function freezeGame(page: Page): Promise<void> {
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(now + PAUSE_AHEAD_MS)
}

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
