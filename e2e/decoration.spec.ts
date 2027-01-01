import { test, expect } from '@playwright/test'
import { openGame, startingAt, cameraSettled, sceneIs, stillOnPage, tileOnPage, bubbleOf, PHONE_TAG } from './game'

test(
  'Bolsa places a flower bed right behind another, Guardar returns them to the same stack, a line of fence is drawn and stored, and the ribbons go straight to the gate, which wears them on the trail too',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    const id = 'canteiro-de-margaridas'
    const ribbons = 'fitas-do-bonfim'
    const fence = 'cerca-de-madeira'
    const errors = await openGame(
      page,
      startingAt(22.5, 31.5) + '&bolsa=' + id + ':2,' + ribbons + ':1,' + fence + ':5',
    )
    const tap = async (p: { x: number; y: number }) =>
      isMobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y)
    const quantityOf = (id: string) =>
      page.evaluate((id) => window.__ff2!.player().inventory.find((s) => s.itemId === id)?.qty, id)
    const quantity = () => quantityOf(id)
    const preview = () => page.evaluate(() => window.__ff2!.movePreview())
    const take = async (id: string) => {
      await tap(await page.evaluate(() => window.__ff2!.bagButtonOnPage()))
      await page.waitForFunction(() => window.__ff2!.bagCellOnPage(0))
      const index = await page.evaluate((id) => window.__ff2!.bagStacks().findIndex((s) => s.itemId === id), id)
      await tap(await stillOnPage(page, () => page.evaluate((i) => window.__ff2!.bagCellOnPage(i)!, index)))
      await tap(await stillOnPage(page, () => page.evaluate(() => window.__ff2!.bagActionOnPage()!)))
    }
    const place = async (id: string) => {
      await take(id)
      await expect.poll(preview).not.toBeNull()
    }
    await cameraSettled(page)
    expect(await quantity()).toBe(2)
    // The second goes in the very next quarter of a square behind the first (Lucas 2027-01-01).
    const beds = [
      { x: 23, y: 32.625 },
      { x: 23, y: 31.875 },
    ]
    for (const [count, bed] of beds.entries()) {
      await place(id)
      await cameraSettled(page)
      const start = (await preview())!.position
      const from = await tileOnPage(page, start.x, start.y)
      const to = await tileOnPage(page, bed.x, bed.y)
      const centre = page.viewportSize()!
      const x = centre.width / 2,
        y = centre.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + to.x - from.x, y + to.y - from.y, { steps: 4 })
      await page.mouse.up()
      await expect.poll(preview).toMatchObject({ position: bed, refusal: null })
      await tap(await stillOnPage(page, async () => (await preview())!.ok))
      await expect.poll(preview).toBeNull()
      await expect.poll(quantity).toBe(count === 0 ? 1 : undefined)
    }
    for (const [count, bed] of beds.entries()) {
      await cameraSettled(page)
      await tap(await tileOnPage(page, bed.x, bed.y))
      await page.waitForFunction(() => window.__ff2!.bubbleOptions().some((o) => o.action === 'store-decoration'))
      await tap(await stillOnPage(page, () => bubbleOf(page, 'store-decoration')))
      await page.waitForFunction(() => !window.__ff2!.pendingCommands())
      await expect.poll(quantity).toBe(count + 1)
    }
    // The fence stays in the hand: one drag lays a line of it, the check puts the rest away.
    await take(fence)
    await page.waitForFunction(() => window.__ff2!.doneButtonOnPage())
    await cameraSettled(page)
    const [post, end] = [await tileOnPage(page, 21, 33), await tileOnPage(page, 24, 33)]
    await page.mouse.move(post.x, post.y)
    await page.mouse.down()
    await page.mouse.move(end.x, end.y, { steps: 6 })
    await page.mouse.up()
    await expect.poll(() => quantityOf(fence)).toBe(2)
    await tap(await page.evaluate(() => window.__ff2!.doneButtonOnPage()!))
    await page.waitForFunction(() => !window.__ff2!.pendingCommands())
    const run = await tileOnPage(page, 22.5, 33)
    await tap({ x: run.x, y: run.y - 10 })
    await tap(await stillOnPage(page, () => bubbleOf(page, 'store-fence-line')))
    await expect.poll(() => quantityOf(fence)).toBe(5)
    // The Bonfim ribbons go only on the gate: the view takes the player there, with the check in reach.
    await place(ribbons)
    expect((await preview())!.refusal).toBeNull()
    await cameraSettled(page)
    await tap(await stillOnPage(page, async () => (await preview())!.ok))
    await page.waitForFunction((id) => !window.__ff2!.player().inventory.some((s) => s.itemId === id), ribbons)
    await expect.poll(preview).toBeNull()
    await openGame(page, startingAt(12, 33.5))
    // The ribbons take the tap in front of the gate, and still offer the way out.
    await cameraSettled(page)
    await tap(await tileOnPage(page, 12, 35.5))
    await tap(await stillOnPage(page, () => bubbleOf(page, 'travel')))
    await sceneIs(page, 'trail')
    await page.waitForFunction(
      (id) => Object.values(window.__ff2world!.gateDecorations()).some((worn) => worn.includes(id)),
      ribbons,
    )
    expect(errors).toEqual([])
  },
)

test(
  'inside the house a grinder and a radio are placed and go back to the bag',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    const errors = await openGame(page, startingAt(12, 16) + '&bolsa=moedor:2,radio-de-pilha:1')
    const tap = async (p: { x: number; y: number }) =>
      isMobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y)
    const bubble = async (id: string) => tap(await stillOnPage(page, () => bubbleOf(page, id)))
    const preview = () => page.evaluate(() => window.__ff2!.movePreview())
    const quantity = (id = 'moedor') =>
      page.evaluate((id) => window.__ff2!.player().inventory.find((s) => s.itemId === id)?.qty ?? 0, id)
    const select = async (id = 'moedor') => {
      await tap(await page.evaluate(() => window.__ff2!.bagButtonOnPage()))
      await page.waitForFunction(() => window.__ff2!.bagCellOnPage(0))
      const index = await page.evaluate((id) => window.__ff2!.bagStacks().findIndex((s) => s.itemId === id), id)
      await tap(await stillOnPage(page, () => page.evaluate((i) => window.__ff2!.bagCellOnPage(i)!, index)))
      await tap(await stillOnPage(page, () => page.evaluate(() => window.__ff2!.bagActionOnPage()!)))
      await expect.poll(preview).toMatchObject({ refusal: null })
    }
    const finish = async (key: 'ok' | 'cancel') => {
      await tap(await stillOnPage(page, async () => (await preview())![key]))
      await expect.poll(preview).toBeNull()
    }
    await cameraSettled(page)
    await tap(await tileOnPage(page, 9.9, 11.2))
    await bubble('enter')
    await page.waitForFunction(() => window.__ff2?.area === 'casa-quarto')
    await select()
    await finish('cancel')
    expect(await quantity()).toBe(2)
    await select()
    const at = (await preview())!.position
    await finish('ok')
    await expect.poll(quantity).toBe(1)
    // Reload without forcing the test's farm spawn or reseeding inventory.
    await page.evaluate(() => history.replaceState(null, '', '?debug&hora=12'))
    await page.reload()
    await page.waitForFunction(() => window.__ff2?.area === 'casa-quarto' && window.__ff2.ready)
    await cameraSettled(page)
    const pt = await tileOnPage(page, at.x, at.y)
    await tap({ x: pt.x, y: pt.y - 12 })
    await bubble('store-decoration')
    await page.waitForFunction(() => !window.__ff2!.pendingCommands())
    await expect.poll(() => quantity()).toBe(2)
    // A small decoration goes indoors too, plays on a tap and comes back (#282).
    await select('radio-de-pilha')
    const spot = (await preview())!.position
    await finish('ok')
    await expect.poll(() => quantity('radio-de-pilha')).toBe(0)
    const tapRadio = async () => {
      const at = await tileOnPage(page, spot.x, spot.y)
      await tap({ x: at.x, y: at.y - 6 })
    }
    await tapRadio()
    await bubble('decorate')
    await page.waitForFunction(() => window.__ff2!.bubbleOptions().length === 0)
    await tapRadio()
    await bubble('store-decoration')
    await expect.poll(() => quantity('radio-de-pilha')).toBe(1)
    expect(errors).toEqual([])
  },
)
