import { expect, test } from '@playwright/test'
import { openGame, position, walkTo } from './game'

/** The camera eases after the player stops; bubble positions on the page are read once it settles. */
const CAMERA_SETTLE_MS = 600
const TWO_FINGER_DRAG_STEPS = 10
const TWO_FINGER_STEP_PX = 12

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
  const end = await walkTo(page, 11, 10)
  expect(end.u).toBeCloseTo(11, 0)
  expect(end.v).toBeCloseTo(10, 0)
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
  await walkTo(page, 19, 13)
  // A point on the well's sprite, a little above its foot.
  const well = await page.evaluate(() => window.__ff2!.tileToPage(20.6, 10.6))
  await page.mouse.click(well.x, well.y)
  const bubbles = await page.evaluate(() => window.__ff2!.bubblesOnPage())
  expect(bubbles).toHaveLength(2)
  await page.mouse.click(bubbles[1]!.x, bubbles[1]!.y)
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'piece:poco', action: 'draw-water' })
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])
})

test('a tap on the field opens an arc of bubbles', async ({ page }) => {
  await openGame(page)
  const field = await page.evaluate(() => window.__ff2!.tileToPage(22.5, 20.5))
  await page.mouse.click(field.x, field.y)
  const bubbles = await page.evaluate(() => window.__ff2!.bubblesOnPage())
  expect(bubbles).toHaveLength(4)
  await page.mouse.click(bubbles[2]!.x, bubbles[2]!.y)
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'zone:plot', action: 'plant' })
})

test('the action key opens the bubbles of the zone the player stands in', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard is desktop only')
  await openGame(page)
  await walkTo(page, 24, 22)
  await page.keyboard.press('e')
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toHaveLength(4)
})

test('the camera keeps the player centred at the map edge, showing the black beyond it', async ({ page }) => {
  await openGame(page)
  const end = await walkTo(page, 0.5, 18)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const onPage = await page.evaluate(([u, v]) => window.__ff2!.tileToPage(u!, v!), [end.u, end.v])
  const box = (await page.locator('canvas').boundingBox())!
  expect(Math.abs(onPage.x - (box.x + box.width / 2))).toBeLessThan(box.width * 0.05)
  expect(Math.abs(onPage.y - (box.y + box.height / 2))).toBeLessThan(box.height * 0.05)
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

  const end = await walkTo(page, 17, 21)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const onPage = await page.evaluate(([u, v]) => window.__ff2!.tileToPage(u!, v!), [end.u, end.v])
  expect(Math.abs(onPage.x - (box.x + box.width / 2))).toBeLessThan(box.width * 0.05)
})
