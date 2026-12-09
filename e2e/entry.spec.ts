import { expect, test, type Page } from '@playwright/test'
import type { ScreenRect } from '../apps/client/src/debug/entryDebugApi'

/** ?entrada shows the entry screens even with the debug API on (?debug alone goes straight to the farm). */
const ENTRY_URL = '/?debug&entrada'
const STEP_TIMEOUT_MS = 10_000
/** Taps on the speech box (bottom of the screen) until the deed's field shows. */
const MAX_DIALOG_TAPS = 12

const scenes = (page: Page) => page.evaluate(() => window.__ff2entry!.scenes())
const buttons = (page: Page) => page.evaluate(() => window.__ff2entry!.buttons())

async function waitForScene(page: Page, key: string): Promise<void> {
  await expect.poll(() => scenes(page), { timeout: STEP_TIMEOUT_MS }).toContain(key)
}

async function press(page: Page, label: string): Promise<void> {
  await expect.poll(() => buttons(page), { timeout: STEP_TIMEOUT_MS }).toContain(label)
  expect(await page.evaluate((l) => window.__ff2entry!.press(l), label)).toBe(true)
}

async function tapScreen(page: Page, fractionY: number): Promise<void> {
  const box = (await page.locator('canvas').boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * fractionY)
}

const overlaps = (a: ScreenRect, b: ScreenRect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/** Taps the middle of an art-px box on the canvas. */
async function tapRect(page: Page, rect: ScreenRect): Promise<void> {
  const canvas = (await page.locator('canvas').boundingBox())!
  const { screen } = await page.evaluate(() => window.__ff2entry!.layout())
  const scale = canvas.width / screen.width
  await page.mouse.click(canvas.x + (rect.x + rect.width / 2) * scale, canvas.y + (rect.y + rect.height / 2) * scale)
}

/**
 * On the biome reveal, Tio Cedinho talks first and no button covers his box; tapping it away removes the box and
 * shows "Começar" whole on screen.
 */
async function checkRevealLayout(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => window.__ff2entry!.layout().dialogs.length)).toBe(1)
  let dialog: ScreenRect | undefined
  let covered = false
  await expect
    .poll(
      async () => {
        const layout = await page.evaluate(() => window.__ff2entry!.layout())
        for (const button of layout.buttons) for (const box of layout.dialogs) covered ||= overlaps(button.rect, box)
        dialog = layout.dialogs[0] ?? dialog
        if (dialog) await tapRect(page, dialog)
        return layout.buttons.map((button) => button.label)
      },
      { timeout: STEP_TIMEOUT_MS },
    )
    .toContain('Começar')
  expect(covered).toBe(false)
  const layout = await page.evaluate(() => window.__ff2entry!.layout())
  expect(layout.dialogs).toEqual([])
  const start = layout.buttons.find((button) => button.label === 'Começar')!.rect
  expect(start.x).toBeGreaterThanOrEqual(0)
  expect(start.y).toBeGreaterThanOrEqual(0)
  expect(start.x + start.width).toBeLessThanOrEqual(layout.screen.width)
  expect(start.y + start.height).toBeLessThanOrEqual(layout.screen.height)
}

async function openTitle(page: Page): Promise<string[]> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(ENTRY_URL)
  await waitForScene(page, 'title')
  // The tap is taken once the game has loaded behind the bar.
  await expect
    .poll(
      async () => {
        await tapScreen(page, 0.5)
        return scenes(page)
      },
      { timeout: STEP_TIMEOUT_MS },
    )
    .not.toContain('title')
  return errors
}

async function signDeed(page: Page): Promise<void> {
  await waitForScene(page, 'farm-creation')
  for (let tap = 0; tap < MAX_DIALOG_TAPS; tap++) {
    if (await page.evaluate(() => window.__ff2entry!.typeName(''))) break
    await tapScreen(page, 0.95)
  }
  await press(page, 'Assinar')
  // An empty name is refused on the deed: still there.
  expect(await buttons(page)).toContain('Assinar')
  expect(await page.evaluate(() => window.__ff2entry!.typeName('Sítio Boa Vista'))).toBe(true)
  expect(await page.evaluate(() => window.__ff2entry!.offscreen())).toEqual([])
  await press(page, 'Assinar')
}

test('a new player goes from the title through login, character and farm creation into the farm', async ({ page }) => {
  const errors = await openTitle(page)
  await waitForScene(page, 'login')
  // The production build (what the preview serves) has no login bypass.
  expect(await buttons(page)).toEqual(['Entrar com Google'])
  await press(page, 'Entrar com Google')

  await waitForScene(page, 'character')
  await press(page, 'Corpo >')
  await press(page, 'Camisa >')
  await press(page, 'Pronto')
  // Without a name the character is not saved.
  expect(await scenes(page)).toContain('character')
  expect(await page.evaluate(() => window.__ff2entry!.typeName('Zé da Roça'))).toBe(true)
  await press(page, 'Pronto')

  await signDeed(page)
  await checkRevealLayout(page)
  await press(page, 'Começar')
  await page.waitForFunction(() => window.__ff2?.ready === true, null, { timeout: STEP_TIMEOUT_MS })
  expect(errors).toEqual([])

  // Back on the title, a player with a farm goes straight in.
  await openTitle(page)
  await page.waitForFunction(() => window.__ff2?.ready === true, null, { timeout: STEP_TIMEOUT_MS })
  expect(await scenes(page)).toEqual(['farm'])
})

test.describe('on a wide, short window (iPhone SE with the browser bars)', () => {
  test.use({ viewport: { width: 375, height: 548 } })

  test('every entry panel fits the screen and "Começar" never covers Tio Cedinho', async ({ page }) => {
    const offscreen = () => page.evaluate(() => window.__ff2entry!.offscreen())
    const errors = await openTitle(page)
    expect(await offscreen()).toEqual([])
    await press(page, 'Entrar com Google')
    await waitForScene(page, 'character')
    expect(await offscreen()).toEqual([])
    expect(await page.evaluate(() => window.__ff2entry!.typeName('Zé da Roça'))).toBe(true)
    await press(page, 'Pronto')
    await signDeed(page)
    await checkRevealLayout(page)
    expect(await offscreen()).toEqual([])
    expect(errors).toEqual([])
  })
})
