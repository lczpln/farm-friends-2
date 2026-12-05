import { expect, test } from '@playwright/test'
import { openGame, position, walkTo } from './game'

/** The camera eases after the player stops; bubble positions on the page are read once it settles. */
const CAMERA_SETTLE_MS = 600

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

test('a tap on the canvas starts a walk', async ({ page }) => {
  await openGame(page)
  const start = await position(page)
  const box = (await page.locator('canvas').boundingBox())!
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.7)
  await page.waitForFunction(() => !window.__ff2!.isWalking())
  const end = await position(page)
  expect(Math.hypot(end.u - start.u, end.v - start.v)).toBeGreaterThan(1)
})

test('a tap on the well opens one action bubble, and choosing it sends the action', async ({ page }) => {
  await openGame(page)
  await walkTo(page, 19, 13)
  // A point on the well's sprite, a little above its foot.
  const well = await page.evaluate(() => window.__ff2!.tileToPage(20.6, 10.6))
  await page.mouse.click(well.x, well.y)
  await page.waitForFunction(() => !window.__ff2!.isWalking())
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const bubbles = await page.evaluate(() => window.__ff2!.bubblesOnPage())
  expect(bubbles).toHaveLength(1)
  await page.mouse.click(bubbles[0]!.x, bubbles[0]!.y)
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'piece:poco', action: 'draw-water' })
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])
})

test('a tap on the field opens an arc of bubbles', async ({ page }) => {
  await openGame(page)
  const field = await page.evaluate(() => window.__ff2!.tileToPage(22.5, 20.5))
  await page.mouse.click(field.x, field.y)
  await page.waitForFunction(() => !window.__ff2!.isWalking())
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const bubbles = await page.evaluate(() => window.__ff2!.bubblesOnPage())
  expect(bubbles).toHaveLength(3)
  await page.mouse.click(bubbles[1]!.x, bubbles[1]!.y)
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'zone:plot', action: 'plant' })
})

test('the action key opens the bubbles of the zone the player stands in', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard is desktop only')
  await openGame(page)
  await walkTo(page, 24, 22)
  await page.keyboard.press('e')
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toHaveLength(3)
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
