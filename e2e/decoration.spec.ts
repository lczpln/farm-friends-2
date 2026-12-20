import { test, expect } from '@playwright/test'
import { openGame, startingAt, cameraSettled, stillOnPage, tileOnPage, bubbleOf, PHONE_TAG } from './game'

test(
  'Bolsa places one flower bed and Guardar returns it to the same stack',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    const id = 'canteiro-de-margaridas'
    const errors = await openGame(page, startingAt(22.5, 31.5) + '&bolsa=' + id + ':2')
    const tap = async (p: { x: number; y: number }) =>
      isMobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y)
    const quantity = () => page.evaluate((id) => window.__ff2!.player().inventory.find((s) => s.itemId === id)?.qty, id)
    const preview = () => page.evaluate(() => window.__ff2!.movePreview())
    await cameraSettled(page)
    expect(await quantity()).toBe(2)
    await tap(await page.evaluate(() => window.__ff2!.bagButtonOnPage()))
    await page.waitForFunction(() => window.__ff2!.bagCellOnPage(0))
    const index = await page.evaluate((id) => window.__ff2!.bagStacks().findIndex((s) => s.itemId === id), id)
    await tap(await stillOnPage(page, () => page.evaluate((i) => window.__ff2!.bagCellOnPage(i)!, index)))
    const button = await stillOnPage(page, () => page.evaluate(() => window.__ff2!.bagActionOnPage()!))
    await tap(button)
    await expect.poll(preview).not.toBeNull()
    const start = (await preview())!.position
    const from = await tileOnPage(page, start.x, start.y)
    const to = await tileOnPage(page, 23.5, 32.5)
    const centre = page.viewportSize()!
    const x = centre.width / 2,
      y = centre.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + to.x - from.x, y + to.y - from.y, { steps: 4 })
    await page.mouse.up()
    await expect.poll(preview).toMatchObject({ position: { x: 23.5, y: 32.5 }, refusal: null })
    const ok = await stillOnPage(page, async () => (await preview())!.ok)
    await tap(ok)
    await expect.poll(preview).toBeNull()
    await expect.poll(quantity).toBe(1)
    await cameraSettled(page)
    await tap(await tileOnPage(page, 23.2, 32.2))
    await page.waitForFunction(() => window.__ff2!.bubbleOptions().some((o) => o.action === 'store-decoration'))
    const save = await stillOnPage(page, () => bubbleOf(page, 'store-decoration'))
    await tap(save)
    await page.waitForFunction(() => !window.__ff2!.pendingCommands())
    await expect.poll(quantity).toBe(2)
    expect(errors).toEqual([])
  },
)
