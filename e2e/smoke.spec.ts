import { expect, test, type Page } from '@playwright/test'
import { PNG } from 'pngjs'
import { PHONE_TAG, bubbleOf, cameraSettled, openGame, position, startingAt, walkTo } from './game'

/** The camera has arrived when the player is within this share of the canvas from its centre. */
const CENTRED_SHARE = 0.05
/** A drag across the whole canvas starts and ends this far inside its edges (CSS px). */
const PIN_DRAG_INSET_PX = 4
/** Half the side of the picture taken of the pin's middle, and the colours its head must show beyond plain paper. */
const PIN_PORTRAIT_CLIP_PX = 8
const PIN_PORTRAIT_MIN_COLOURS = 8
const TWO_FINGER_DRAG_STEPS = 10
const TWO_FINGER_STEP_PX = 12

const bubbleActions = (page: Page) => page.evaluate(() => window.__ff2!.bubbleOptions().map((option) => option.action))

test('the keyboard walks and turns the farmer, and the action key opens the bubbles of the zone', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'keyboard is desktop only')
  // In front of the garden fence (#139), where the action key finds a zone after a walk in through the gate.
  await openGame(page, startingAt(20, 24.4))
  const start = await position(page)
  await page.keyboard.down('d')
  await page.waitForTimeout(400)
  await page.keyboard.up('d')
  const end = await position(page)
  // Screen-right on iso ground is +u and -v.
  expect(end.u).toBeGreaterThan(start.u)
  expect(end.v).toBeLessThan(start.v)
  expect(await page.evaluate(() => window.__ff2!.facing())).toBe('right')

  await walkTo(page, 20, 20)
  await page.keyboard.press('e')
  expect(await bubbleActions(page)).toContain('walk')
  expect((await bubbleActions(page)).length).toBeGreaterThan(1)
})

test(
  'a tap on empty ground opens a single "walk" bubble, and choosing it walks there',
  { tag: PHONE_TAG },
  async ({ page }) => {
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
  },
)

test('a tap on a thing opens "walk" and the actions that fit it: grass, tilled plot, well', async ({ page }) => {
  await openGame(page)
  const grass = await page.evaluate(() => window.__ff2!.tileToPage(18.5, 21.5))
  await page.mouse.click(grass.x, grass.y)
  // (18, 21) is outside the starting 4x4 garden (u 18..21, v 17..20), so only 'walk' is offered.
  expect(await bubbleActions(page)).toEqual(['walk'])
  // A tap beside open bubbles only closes them; the next tap opens new ones.
  const beside = await page.evaluate(() => window.__ff2!.tileToPage(20.5, 21.5))
  await page.mouse.click(beside.x, beside.y)
  expect(await bubbleActions(page)).toEqual([])
  const tilled = await page.evaluate(() => window.__ff2!.tileToPage(19.5, 18.5))
  await page.mouse.click(tilled.x, tilled.y)
  expect(await bubbleActions(page)).toEqual(['walk', 'plant', 'water'])
  const plant = await bubbleOf(page, 'plant')
  await page.mouse.click(plant.x, plant.y)
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'zone:plot', action: 'plant' })

  await walkTo(page, 19, 12.5)
  await cameraSettled(page)
  // A point on the well's sprite, a little above its foot.
  const well = await page.evaluate(() => window.__ff2!.tileToPage(18.6, 9.1))
  // The seed arc is still open: the first tap on the well only closes it.
  await page.mouse.click(well.x, well.y)
  expect(await bubbleActions(page)).toEqual([])
  await page.mouse.click(well.x, well.y)
  expect(await bubbleActions(page)).toEqual(['walk', 'draw-water'])
  const draw = await bubbleOf(page, 'draw-water')
  await page.mouse.click(draw.x, draw.y)
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'piece:poco', action: 'draw-water' })
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])
})

test(
  'dragging with two fingers pans the camera and opens no bubbles',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch only')
    await openGame(page)
    await cameraSettled(page)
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
  },
)

test("a one-finger drag pans the camera; the farmer's pin and a walk order each bring it back to the player", async ({
  page,
}) => {
  await openGame(page)
  await cameraSettled(page)
  const before = await page.evaluate(() => window.__ff2!.cameraScroll())
  const box = (await page.locator('canvas').boundingBox())!
  const drag = async (fromX: number, toX: number, dy: number) => {
    await page.mouse.move(fromX, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(toX, box.y + box.height / 2 + dy, { steps: 10 })
    await page.mouse.up()
  }
  // The farmer at the middle, dragged across the whole canvas: they leave the screen.
  await drag(box.x + PIN_DRAG_INSET_PX, box.x + box.width - PIN_DRAG_INSET_PX, 0)
  const after = await page.evaluate(() => window.__ff2!.cameraScroll())
  expect(after.x).toBeLessThan(before.x - 10)
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])

  // The camera glides a little each frame, so how long it takes depends on the frame rate: wait for it to arrive.
  const offCentre = async (u: number, v: number) => {
    const onPage = await page.evaluate(([tu, tv]) => window.__ff2!.tileToPage(tu!, tv!), [u, v])
    return Math.max(
      Math.abs(onPage.x - (box.x + box.width / 2)) / box.width,
      Math.abs(onPage.y - (box.y + box.height / 2)) / box.height,
    )
  }
  // A pin on the screen's edge shows where the farmer went; a tap on it glides the view back and it goes away.
  const readPin = () => page.evaluate(() => window.__ff2!.farmerPinOnPage())
  await expect.poll(readPin).not.toBeNull()
  // Its hit circle is centred on it, so a tap on its middle lands while it is still springing in.
  const pin = await readPin()
  expect(pin!.x).toBeGreaterThan(box.x + box.width / 2)
  // The disc shows the farmer's head, not blank paper: the middle of the pin holds many colours (hat, face, shirt).
  await expect
    .poll(async () => {
      const at = (await readPin())!
      const shot = PNG.sync.read(
        await page.screenshot({
          clip: {
            x: at.x - PIN_PORTRAIT_CLIP_PX,
            y: at.y - PIN_PORTRAIT_CLIP_PX,
            width: PIN_PORTRAIT_CLIP_PX * 2,
            height: PIN_PORTRAIT_CLIP_PX * 2,
          },
        }),
      )
      const colours = new Set<number>()
      for (let i = 0; i < shot.data.length; i += 4)
        colours.add((shot.data[i]! << 16) | (shot.data[i + 1]! << 8) | shot.data[i + 2]!)
      return colours.size
    })
    .toBeGreaterThan(PIN_PORTRAIT_MIN_COLOURS)
  await page.mouse.click(pin!.x, pin!.y)
  const here = await position(page)
  await expect.poll(() => offCentre(here.u, here.v)).toBeLessThan(CENTRED_SHARE)
  await expect.poll(readPin).toBeNull()
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])

  await drag(box.x + box.width / 2, box.x + box.width / 2 + 80, 80)
  const end = await walkTo(page, 15, 21)
  await expect.poll(() => offCentre(end.u, end.v)).toBeLessThan(CENTRED_SHARE)
})
