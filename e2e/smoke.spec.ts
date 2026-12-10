import { expect, test, type Page } from '@playwright/test'
import { openGame, position, walkTo } from './game'

/** The camera eases after the player stops; bubble positions on the page are read once it settles. */
const CAMERA_SETTLE_MS = 600
/** The camera has arrived when the player is within this share of the canvas from its centre. */
const CENTRED_SHARE = 0.05
const CAMERA_ARRIVE_TIMEOUT_MS = 10_000
const TWO_FINGER_DRAG_STEPS = 10
const TWO_FINGER_STEP_PX = 12
const DRAG_STEPS = 8
/** The till drag crosses these two field cells (u, v), through their centres. */
const DRAGGED_CELLS = [
  [23, 20],
  [23, 21],
] as const
const DRAGGED_CELL_CENTRES = DRAGGED_CELLS.map(([u, v]) => [u + 0.5, v + 0.5] as [number, number])
const TILLED = 'terra-arada'
const WORK_TIMEOUT_MS = 15_000

test('loads the farm without console errors', async ({ page }) => {
  const errors = await openGame(page)
  await expect(page.locator('canvas')).toBeVisible()
  expect(errors).toEqual([])
})

test('walks with the keyboard and turns to face the way it goes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard is desktop only')
  await openGame(page)
  const start = await position(page)
  await page.keyboard.down('d')
  await page.waitForTimeout(400)
  await page.keyboard.up('d')
  const end = await position(page)
  // Screen-right on iso ground is +u and -v.
  expect(end.u).toBeGreaterThan(start.u)
  expect(end.v).toBeLessThan(start.v)
  expect(await page.evaluate(() => window.__ff2!.facing())).toBe('right')
})

test('walks to a tapped point around the house', async ({ page }) => {
  await openGame(page)
  // Behind the house: the straight line from the spawn crosses it, so this needs a path.
  const end = await walkTo(page, 11, 7)
  expect(end.u).toBeCloseTo(11, 0)
  expect(end.v).toBeCloseTo(7, 0)
})

test('a tap on empty ground opens a single "walk" bubble, and choosing it walks there', async ({ page }) => {
  await openGame(page)
  const start = await position(page)
  const spot = await page.evaluate(() => window.__ff2!.tileToPage(15.5, 21.5))
  await page.mouse.click(spot.x, spot.y)
  expect(await page.evaluate(() => window.__ff2!.isWalking())).toBe(false)
  const bubbles = await page.evaluate(() => window.__ff2!.bubblesOnPage())
  expect(bubbles).toHaveLength(1)
  await page.mouse.click(bubbles[0]!.x, bubbles[0]!.y)
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'ground', action: 'walk' })
  await page.waitForFunction(() => !window.__ff2!.isWalking())
  const end = await position(page)
  expect(Math.hypot(end.u - start.u, end.v - start.v)).toBeGreaterThan(1)
  expect(end.u).toBeCloseTo(15.5, 0)
})

test('a tap on the well opens "walk" and its action, and choosing the action sends it', async ({ page }) => {
  await openGame(page)
  await walkTo(page, 19, 12.5)
  // A point on the well's sprite, a little above its foot.
  const well = await page.evaluate(() => window.__ff2!.tileToPage(18.6, 9.1))
  await page.mouse.click(well.x, well.y)
  const bubbles = await page.evaluate(() => window.__ff2!.bubblesOnPage())
  expect(bubbles).toHaveLength(2)
  await page.mouse.click(bubbles[1]!.x, bubbles[1]!.y)
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'piece:poco', action: 'draw-water' })
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])
})

test('a tap on the field opens the actions that fit the plot', async ({ page }) => {
  await openGame(page)
  const grass = await page.evaluate(() => window.__ff2!.tileToPage(18.5, 21.5))
  await page.mouse.click(grass.x, grass.y)
  expect(await bubbleActions(page)).toEqual(['walk', 'till'])
  await page.mouse.click(grass.x, grass.y + 200)
  const tilled = await page.evaluate(() => window.__ff2!.tileToPage(19.5, 18.5))
  await page.mouse.click(tilled.x, tilled.y)
  expect(await bubbleActions(page)).toEqual(['walk', 'plant', 'water'])
  await clickBubble(page, 'plant')
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'zone:plot', action: 'plant' })
})

test('the action key opens the bubbles of the zone the player stands in', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard is desktop only')
  await openGame(page)
  await walkTo(page, 20, 22)
  await page.keyboard.press('e')
  expect(await bubbleActions(page)).toContain('walk')
  expect((await bubbleActions(page)).length).toBeGreaterThan(1)
})

test('the camera keeps the player centred at the map edge, showing the black beyond it', async ({ page }) => {
  await openGame(page)
  const end = await walkTo(page, 0.5, 18)
  const box = (await page.locator('canvas').boundingBox())!
  // The camera glides a little each frame, so on a slow CI runner it is still on its way after CAMERA_SETTLE_MS:
  // wait for it to arrive rather than for a fixed time.
  const offCentre = async () => {
    const onPage = await page.evaluate(([u, v]) => window.__ff2!.tileToPage(u!, v!), [end.u, end.v])
    return Math.max(
      Math.abs(onPage.x - (box.x + box.width / 2)) / box.width,
      Math.abs(onPage.y - (box.y + box.height / 2)) / box.height,
    )
  }
  await expect.poll(offCentre, { timeout: CAMERA_ARRIVE_TIMEOUT_MS }).toBeLessThan(CENTRED_SHARE)
})

test('dragging with two fingers pans the camera and opens no bubbles', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only')
  await openGame(page)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const before = await page.evaluate(() => window.__ff2!.cameraScroll())
  const box = (await page.locator('canvas').boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const fingers = (dy: number) => [
    { x: box.x + box.width * 0.4, y: box.y + box.height * 0.5 + dy, id: 1 },
    { x: box.x + box.width * 0.6, y: box.y + box.height * 0.5 + dy, id: 2 },
  ]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(0) })
  for (let step = 1; step <= TWO_FINGER_DRAG_STEPS; step++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(step * TWO_FINGER_STEP_PX) })
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const after = await page.evaluate(() => window.__ff2!.cameraScroll())
  // Fingers moved down, so the camera scrolls up (shows what is above).
  expect(after.y).toBeLessThan(before.y - 10)
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])
})

test('a one-finger drag on the ground pans the camera, and a walk order brings it back to the player', async ({
  page,
}) => {
  await openGame(page)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const before = await page.evaluate(() => window.__ff2!.cameraScroll())
  const box = (await page.locator('canvas').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 80, { steps: 10 })
  await page.mouse.up()
  const after = await page.evaluate(() => window.__ff2!.cameraScroll())
  expect(after.x).toBeLessThan(before.x - 10)
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])

  const end = await walkTo(page, 15, 21)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const onPage = await page.evaluate(([u, v]) => window.__ff2!.tileToPage(u!, v!), [end.u, end.v])
  expect(Math.abs(onPage.x - (box.x + box.width / 2))).toBeLessThan(box.width * 0.05)
})

const bubbleActions = (page: Page) => page.evaluate(() => window.__ff2!.bubbleOptions().map((option) => option.action))

/** Where the open bubble of an action (or of a seed, on the planting arc) is on the page. */
async function bubbleOf(page: Page, action: string, seedId?: string): Promise<{ x: number; y: number }> {
  const options = await page.evaluate(() => window.__ff2!.bubbleOptions())
  const index = options.findIndex((o) => o.action === action && (seedId === undefined || o.seedId === seedId))
  if (index < 0) throw new Error(`no bubble for ${action} ${seedId ?? ''}`)
  return (await page.evaluate(() => window.__ff2!.bubblesOnPage()))[index]!
}

async function clickBubble(page: Page, action: string, seedId?: string): Promise<void> {
  const bubble = await bubbleOf(page, action, seedId)
  await page.mouse.click(bubble.x, bubble.y)
}

/** Press a bubble and drag the finger (mouse) over ground points (tiles), then lift. */
async function dragFromBubble(page: Page, bubble: { x: number; y: number }, over: readonly [number, number][]) {
  await page.mouse.move(bubble.x, bubble.y)
  await page.mouse.down()
  for (const [u, v] of over) {
    const point = await page.evaluate(([tu, tv]) => window.__ff2!.tileToPage(tu!, tv!), [u, v])
    await page.mouse.move(point.x, point.y, { steps: DRAG_STEPS })
  }
  await page.mouse.up()
}

const waitForWorkDone = (page: Page) =>
  page.waitForFunction(() => window.__ff2!.pendingWork() === 0, null, { timeout: WORK_TIMEOUT_MS })

/** Samples the farmer's animation every frame from now on, so a short work cycle is never missed by a slow runner. */
const recordAnimations = (page: Page) =>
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
const recordedAnimations = (page: Page) =>
  page.evaluate(() => [...(window as unknown as { __animations: Set<string> }).__animations])

test('dragging from the "till" bubble marks the cells crossed and the farmer tills them', async ({ page }) => {
  // A walk, a drag and four tillings: about 10 s locally, past 30 s on CI runners (about 4.5x slower).
  test.slow()
  await openGame(page)
  await walkTo(page, 21, 22)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  expect(await page.evaluate(() => window.__ff2!.soil(23, 20).terrain)).toBe('grama')
  const field = await page.evaluate(() => window.__ff2!.tileToPage(23.5, 20.5))
  await page.mouse.click(field.x, field.y)
  expect(await bubbleActions(page)).toEqual(['walk', 'till'])
  await recordAnimations(page)
  await dragFromBubble(page, await bubbleOf(page, 'till'), DRAGGED_CELL_CENTRES)
  // The farmer starts on the first cell while the finger still drags, so on a slow runner it can be tilled already:
  // both cells count as marked whether they wait in the queue or are done.
  const marked = await page.evaluate(
    ([cells, tilled]) =>
      window.__ff2!.pendingWork() + cells.filter(([u, v]) => window.__ff2!.soil(u!, v!).terrain === tilled).length,
    [DRAGGED_CELLS, TILLED] as const,
  )
  expect(marked).toBeGreaterThanOrEqual(DRAGGED_CELLS.length)
  expect(await page.evaluate(() => window.__ff2!.toolInHand())).toBeNull()
  await waitForWorkDone(page)
  expect(await page.evaluate(() => window.__ff2!.soil(23, 20).terrain)).toBe('terra-arada')
  expect(await page.evaluate(() => window.__ff2!.soil(23, 21).terrain)).toBe('terra-arada')
  // The farmer swung the hoe (critique 01: work reads as work), then went back to standing.
  expect((await recordedAnimations(page)).some((key) => key.startsWith('arar-'))).toBe(true)
  await expect.poll(() => page.evaluate(() => window.__ff2!.animation())).toMatch(/^idle-/)
})

test('a tap on the "water" bubble holds the can: taps mark cells until "Pronto", then the farmer waters', async ({
  page,
}) => {
  await openGame(page)
  await walkTo(page, 19.5, 21.5)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const first = await page.evaluate(() => window.__ff2!.tileToPage(19.5, 19.5))
  await page.mouse.click(first.x, first.y)
  await clickBubble(page, 'water')
  expect(await page.evaluate(() => window.__ff2!.toolInHand())).toBe('water')
  const second = await page.evaluate(() => window.__ff2!.tileToPage(20.5, 19.5))
  await page.mouse.click(second.x, second.y)
  // With the tool in hand a tap marks the cell; it opens no bubbles.
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])
  const done = (await page.evaluate(() => window.__ff2!.doneButtonOnPage()))!
  await page.mouse.click(done.x, done.y)
  expect(await page.evaluate(() => window.__ff2!.toolInHand())).toBeNull()
  await waitForWorkDone(page)
  expect(await page.evaluate(() => window.__ff2!.soil(19, 19).wet)).toBe(true)
  expect(await page.evaluate(() => window.__ff2!.soil(20, 19).wet)).toBe(true)
  expect(await page.evaluate(() => window.__ff2!.soil(21, 19).wet)).toBe(false)
})
