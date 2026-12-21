import { test, expect } from '@playwright/test'
import { signUp } from './online'
import { openGame, cameraSettled, stillOnPage, tileOnPage, bubbleOf, PHONE_TAG } from './game'
test('inside the coop place a mill, grind corn and feed one hen', { tag: PHONE_TAG }, async ({ page, isMobile }) => {
  const name = 'Coop' + Math.random().toString(36).slice(2, 8)
  await signUp(page, name, 'Sitio ' + name, 'campo')
  expect((await page.request.post('/api/e2e/coop', { data: { size: 4 } })).status()).toBe(204)
  const errors = await openGame(page)
  const tap = async ({ x, y }: { x: number; y: number }) =>
    isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
  const bubble = async (id: string, seed?: string) => tap(await stillOnPage(page, () => bubbleOf(page, id, seed)))
  const tile = async (x: number, y: number) => tap(await tileOnPage(page, x, y))
  const preview = () => page.evaluate(() => window.__ff2!.movePreview())
  const quantity = (id: string) =>
    page.evaluate((id) => window.__ff2!.player().inventory.find((s) => s.itemId === id)?.qty ?? 0, id)
  await cameraSettled(page)
  await tile(7.9, 19.7)
  await bubble('enter')
  await page.waitForFunction(() => window.__ff2?.area === 'galinheiro')
  await cameraSettled(page)
  await tap(await page.evaluate(() => window.__ff2!.bagButtonOnPage()))
  await page.waitForFunction(() => window.__ff2!.bagCellOnPage(0))
  const index = await page.evaluate(() => window.__ff2!.bagStacks().findIndex((s) => s.itemId === 'moedor'))
  await tap(await stillOnPage(page, () => page.evaluate((i) => window.__ff2!.bagCellOnPage(i)!, index)))
  await tap(await stillOnPage(page, () => page.evaluate(() => window.__ff2!.bagActionOnPage()!)))
  await expect.poll(preview).toMatchObject({ refusal: null })
  const at = (await preview())!.position
  await tap(await stillOnPage(page, async () => (await preview())!.ok))
  await expect.poll(preview).toBeNull()
  const pt = await tileOnPage(page, at.x, at.y)
  await tap({ x: pt.x, y: pt.y - 12 })
  await bubble('grind', 'milho')
  await expect.poll(() => quantity('racao')).toBe(4)
  await tile(1.6, 0.5)
  await bubble('feed')
  await expect.poll(() => quantity('racao')).toBe(3)
  await page.waitForFunction(() => !window.__ff2!.pendingCommands())
  expect(await quantity('racao')).toBe(3)
  expect(await page.evaluate(() => window.__ff2!.player().fedSlots)).toEqual([true, false, false, false])
  const nest = await tileOnPage(page, 0.5, 1.5)
  await tap(nest)
  await tap(nest)
  await page.waitForFunction(
    () =>
      !window.__ff2!.pendingCommands() &&
      window.__ff2!.player().inventory.some((s) => s.itemId === 'ovo' && s.quality === 2),
  )
  await page.reload()
  await page.waitForFunction(() => window.__ff2?.ready && window.__ff2.area === 'galinheiro')
  await cameraSettled(page)
  expect(await page.evaluate(() => window.__ff2!.player().fedSlots)).toEqual([true, false, false, false])
  const mill = await tileOnPage(page, at.x, at.y)
  await tap({ x: mill.x, y: mill.y - 12 })
  await bubble('store-decoration')
  await expect.poll(() => quantity('moedor')).toBe(1)
  await page.waitForFunction(() => !window.__ff2!.pendingCommands())
  await tile(2.5, 5.5)
  await bubble('enter')
  await page.waitForFunction(() => window.__ff2?.area === 'farm')
  expect(errors).toEqual([])
})

test(
  'enter a barn, feed the cow, collect starred milk and leave through the double door',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    const name = 'Barn' + Math.random().toString(36).slice(2, 8)
    await signUp(page, name, 'Sitio ' + name, 'campo')
    expect((await page.request.post('/api/e2e/coop', { data: { size: 4, barn: true } })).status()).toBe(204)
    const errors = await openGame(page, 'debug&hora=12')
    const tap = async ({ x, y }: { x: number; y: number }) =>
      isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
    const bubble = async (id: string, seed?: string) => tap(await stillOnPage(page, () => bubbleOf(page, id, seed)))
    const tile = async (x: number, y: number) => tap(await tileOnPage(page, x, y))
    await cameraSettled(page)
    await tile(7.9, 19.7)
    await bubble('enter')
    await page.waitForFunction(() => window.__ff2?.area === 'celeiro')
    await cameraSettled(page)
    await tile(0.5, 4.5)
    await bubble('feed')
    await page.waitForFunction(() => window.__ff2!.player().fedStalls[0] && !window.__ff2!.pendingCommands())
    expect(await page.evaluate(() => window.__ff2!.player().inventory.find((s) => s.itemId === 'racao')?.qty)).toBe(11)
    const cow = await tileOnPage(page, 1.35, 4.1)
    await tap(cow)
    await tap(cow)
    await page.waitForFunction(
      () =>
        window.__ff2!.player().inventory.some((s) => s.itemId === 'leite-vaca' && s.quality === 2) &&
        !window.__ff2!.pendingCommands(),
    )
    await tile(4, 6.5)
    await bubble('enter')
    await page.waitForFunction(() => window.__ff2?.area === 'farm')
    expect(errors).toEqual([])
  },
)
