import { test, expect } from '@playwright/test'
import { signUp } from './online'
import { openGame, cameraSettled, stillOnPage, tileOnPage, bubbleOf, PHONE_TAG, waitForWorkDone } from './game'

test(
  'enter the repaired estufa, till, plant, water and walk out through the sill',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    const name = 'Flor' + Math.random().toString(36).slice(2, 8)
    await signUp(page, name, 'Sitio ' + name, 'campo')
    expect((await page.request.post('/api/e2e/estufa', { data: { level: 1 } })).status()).toBe(204)
    const errors = await openGame(page, 'perf&hora=12')
    const tap = async ({ x, y }: { x: number; y: number }) =>
      isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
    const tile = async (x: number, y: number) => tap(await tileOnPage(page, x, y))
    const bubble = async (action: string, seed?: string) =>
      tap(await stillOnPage(page, () => bubbleOf(page, action, seed)))
    const capture = async (id: string) => {
      if (process.env.FF2_CAPTURE) {
        await page.waitForTimeout(750)
        await page.screenshot({
          scale: 'css',
          path: 'perf/results/276/' + (isMobile ? 'phone' : 'desktop') + '-' + id + '.png',
        })
      }
    }
    await cameraSettled(page)
    await tile(18.8, 29.4)
    await capture('door')
    await bubble('enter')
    await page.waitForFunction(() => window.__ff2?.area === 'estufa')
    await cameraSettled(page)
    await capture('room')
    const work = async () => {
      await waitForWorkDone(page)
      await page.waitForFunction(() => !window.__ff2!.pendingCommands())
      if (await page.evaluate(() => window.__ff2!.toolInHand())) await tile(0.5, 3.5)
    }
    await tile(2.5, 2.5)
    await bubble('till')
    await work()
    await expect.poll(() => page.evaluate(() => window.__ff2!.tile(2, 2))).toMatchObject({ tilled: true, wet: false })
    await capture('dry')
    await tile(2.5, 2.5)
    await bubble('plant')
    await bubble('plant', 'semente-rabanete')
    await work()
    await expect
      .poll(() => page.evaluate(() => window.__ff2!.tile(2, 2)))
      .toMatchObject({ crop: 'rabanete', wet: false })
    await capture('seed')
    await tile(2.5, 2.5)
    await bubble('water')
    await work()
    await expect
      .poll(() => page.evaluate(() => window.__ff2!.tile(2, 2)))
      .toMatchObject({ crop: 'rabanete', wet: true })
    await capture('wet')
    await tile(2.5, 5.5)
    await bubble('enter')
    await page.waitForFunction(() => window.__ff2?.area === 'farm')
    expect(errors).toEqual([])
  },
)

test(
  'harvest inside the upgraded estufa and keep the crop count after returning',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    const name = 'Sol' + Math.random().toString(36).slice(2, 8)
    await signUp(page, name, 'Sitio ' + name, 'campo')
    const level = isMobile ? 3 : 2
    expect((await page.request.post('/api/e2e/estufa', { data: { level, planted: true } })).status()).toBe(204)
    const errors = await openGame(page, 'perf&hora=12')
    const tap = async ({ x, y }: { x: number; y: number }) =>
      isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
    const tile = async (x: number, y: number) => tap(await tileOnPage(page, x, y))
    const bubble = async (action: string) => tap(await stillOnPage(page, () => bubbleOf(page, action)))
    await cameraSettled(page)
    if (process.env.FF2_CAPTURE)
      await page.screenshot({ scale: 'css', path: 'perf/results/276/exterior-' + level + '.png' })
    await tile(18.8, 29.4)
    await bubble('enter')
    await page.waitForFunction(() => window.__ff2?.area === 'estufa')
    await cameraSettled(page)
    if (process.env.FF2_CAPTURE)
      await page.screenshot({ scale: 'css', path: 'perf/results/276/room-' + level + '.png' })
    await tile(2.5, 3.5)
    await bubble('harvest')
    await expect.poll(() => page.evaluate(() => window.__ff2!.tile(2, 3)?.crop)).toBeNull()
    await page.waitForFunction(() => !window.__ff2!.pendingCommands())
    await page.reload()
    await page.waitForFunction(() => window.__ff2?.ready && window.__ff2.area === 'estufa')
    expect(await page.evaluate(() => window.__ff2!.tile(2, 3)?.crop)).toBeNull()
    expect(errors).toEqual([])
  },
)
