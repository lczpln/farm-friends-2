import { GARDEN_STEPS } from '@ff2/shared'
import { test, expect } from '@playwright/test'
import { signUp } from './online'
import { openGame, cameraSettled, stillOnPage, tileOnPage, bubbleOf, PHONE_TAG, walkTo } from './game'

for (const stage of ['built', 'plan', 'move'] as const)
  test('second garden ' + stage, { tag: PHONE_TAG }, async ({ page, isMobile }) => {
    const name = 'Sol' + Math.random().toString(36).slice(2, 8)

    await signUp(page, name, 'Sitio ' + name, 'campo')
    const response = await page.request.post('/api/e2e/garden', { data: { stage: stage === 'move' ? 'built' : stage } })
    expect(response.status(), await response.text()).toBe(204)
    const tap = ({ x, y }: { x: number; y: number }) => (isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
    const player = () => page.evaluate(() => window.__ff2!.player())
    const errors = await openGame(page, 'perf&hora=12')
    await cameraSettled(page)
    expect((await player()).garden).toEqual({ cols: 4, rows: 4 })
    const preview = () => page.evaluate(() => window.__ff2!.movePreview())
    if (stage === 'plan') {
      await expect.poll(preview).toMatchObject({ refusal: null })
      await tap(await stillOnPage(page, async () => (await preview())!.ok))
      await expect.poll(preview).toBeNull()
      await expect.poll(player).toMatchObject({ reis: 1_140_000, secondGarden: { building: true, bica: 0 } })
    } else if (stage === 'move') {
      await tap(await tileOnPage(page, 27.5, 18.5))
      await tap(await stillOnPage(page, () => bubbleOf(page, 'till')))
      await expect.poll(() => page.evaluate(() => window.__ff2!.tile(27, 18)?.tilled)).toBe(true)
      await page.waitForFunction(() => !window.__ff2!.pendingCommands() && !window.__ff2!.pendingWork())
      if (await page.evaluate(() => window.__ff2!.toolInHand())) await tap(await tileOnPage(page, 25, 19))
      await cameraSettled(page)
      await walkTo(page, 25, 18)
      await cameraSettled(page)
      await tap(await stillOnPage(page, () => page.evaluate(() => window.__ff2!.gardenSignOnPage('second')!)))
      await tap(await stillOnPage(page, () => bubbleOf(page, 'move')))
      await expect.poll(preview).toMatchObject({ position: { x: 26, y: 17 } })
      await cameraSettled(page)
      const from = await tileOnPage(page, 27.5, 18.5)
      const to = await tileOnPage(page, 28.5, 19.5)
      if (isMobile) {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
        const steps = 8
        for (let i = 1; i <= steps; i++) {
          const x = from.x + ((to.x - from.x) * i) / steps
          const y = from.y + ((to.y - from.y) * i) / steps
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await cdp.detach()
      } else {
        await page.mouse.move(from.x, from.y)
        await page.mouse.down()
        await page.mouse.move(to.x, to.y, { steps: 8 })
        await page.mouse.up()
      }
      await expect.poll(preview).toMatchObject({ position: { x: 27, y: 18 }, refusal: null })
      await tap(await stillOnPage(page, async () => (await preview())!.ok))
      await expect.poll(preview).toBeNull()
      await expect.poll(() => page.evaluate(() => window.__ff2!.tile(28, 19)?.tilled)).toBe(true)
      await page.reload()
      await page.waitForFunction(() => window.__ff2?.ready)
      expect(await page.evaluate(() => window.__ff2!.tile(28, 19)?.tilled)).toBe(true)
    } else {
      const pt = await tileOnPage(page, 26, 15.4)
      await tap({ x: pt.x, y: pt.y - 12 })
      await tap(await stillOnPage(page, () => bubbleOf(page, 'repair-info')))
      await page.waitForFunction(() => window.__ff2!.bagActionOnPage())
      await tap(await stillOnPage(page, () => page.evaluate(() => window.__ff2!.bagActionOnPage()!)))
      await expect.poll(player).toMatchObject({ bicaJob: 'second', reis: 840_000, bica: 2, secondGarden: { bica: 0 } })
      await page.reload()
      await page.waitForFunction(() => window.__ff2?.ready)
      await expect.poll(player).toMatchObject({ bicaJob: 'second', reis: 840_000, bica: 2, secondGarden: { bica: 0 } })
    }
    expect(errors).toEqual([])
  })

test(
  'the second sign sells all four fence steps without touching the first garden',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    const name = 'Flor' + Math.random().toString(36).slice(2, 8)
    await signUp(page, name, 'Sitio ' + name, 'campo')
    const response = await page.request.post('/api/e2e/garden', { data: { stage: 'expand' } })
    expect(response.status(), await response.text()).toBe(204)
    const errors = await openGame(page, 'perf&hora=12')
    const tap = ({ x, y }: { x: number; y: number }) => (isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
    const player = () => page.evaluate(() => window.__ff2!.player())
    const sign = () => stillOnPage(page, () => page.evaluate(() => window.__ff2!.gardenSignOnPage('second')!))
    let reis = (await player()).reis
    for (const { cols, rows, price } of GARDEN_STEPS) {
      await cameraSettled(page)
      await tap(await sign())
      await tap(await stillOnPage(page, () => bubbleOf(page, 'grow-garden')))
      reis -= price
      await expect.poll(player, { timeout: 12000 }).toMatchObject({ reis, secondGarden: { size: { cols, rows } } })
      await page.waitForFunction(() => !window.__ff2!.gardenBusy() && !window.__ff2!.pendingCommands())
      expect(await player()).toMatchObject({
        reis,
        garden: { cols: 4, rows: 4 },
        bica: 2,
        secondGarden: { size: { cols, rows }, bica: 2 },
      })
    }
    await cameraSettled(page)
    // A crown covers this last sign. The trunk remains selectable at its own foot.
    const trunk = await tileOnPage(page, 30, 29)
    await tap({ x: trunk.x, y: trunk.y - 8 })
    expect(await page.evaluate(() => window.__ff2!.bubbleOptions().map((o) => o.action))).toContain('chop')
    await tap(await sign())
    await page.waitForFunction(() => !window.__ff2!.bubbleOptions().length)
    await tap(await sign())
    const actions = await page.evaluate(() => window.__ff2!.bubbleOptions().map((o) => o.action))
    expect(actions).toContain('move')
    expect(actions).not.toContain('grow-garden')
    await page.reload()
    await page.waitForFunction(() => window.__ff2?.ready)
    expect(await player()).toMatchObject({
      reis,
      garden: { cols: 4, rows: 4 },
      secondGarden: { size: { cols: 6, rows: 6 } },
    })
    expect(errors).toEqual([])
  },
)
