import { expect, test, type Page } from '@playwright/test'
import type { ScreenRect } from '../apps/client/src/debug/entryDebugApi'
import { E2E_HOUR } from './game'

/** ?entrada shows the entry screens even with the debug API on (?debug alone goes straight to the farm). */
const ENTRY_URL = `/?debug&entrada&${E2E_HOUR}`
const STEP_TIMEOUT_MS = 10_000
const WHOLE_ENTRY_TIMEOUT_MS = 90_000
/** Taps on the speech box (bottom of the screen) until the deed's field shows. */
const MAX_DIALOG_TAPS = 20
/** Phaser checks the canvas's place on the page every 500 ms (ScaleManager.resizeInterval); wait past one check. */
const CANVAS_MOVE_CHECK_MS = 1_200
/** The share of the window a phone keyboard leaves above it. */
const KEYBOARD_LEFT_SHARE = 0.55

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

/** The checks play a dev-login build; Google's page is out of reach, so a fresh dev player signs in. */
async function signInAsNewPlayer(page: Page): Promise<void> {
  const signedIn = await page.evaluate(
    async (name) => {
      const response = await fetch('/api/auth/dev/sign-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      return response.status
    },
    `Novo${Math.random().toString(36).slice(2, 8)}`,
  )
  expect(signedIn).toBe(200)
  await openTitle(page)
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
  const farmName = `Sítio ${Math.random().toString(36).slice(2, 8)}`
  expect(await page.evaluate((name) => window.__ff2entry!.typeName(name), farmName)).toBe(true)
  expect(await page.evaluate(() => window.__ff2entry!.offscreen())).toEqual([])
  await press(page, 'Assinar')
}

test('a new player goes from the title through login, character and farm creation into the farm', async ({ page }) => {
  // the whole entry flow, three character steps and two loads of the game: more than the default 30 s on CI's 2 cores
  test.setTimeout(WHOLE_ENTRY_TIMEOUT_MS)
  const errors = await openTitle(page)
  await waitForScene(page, 'login')
  expect(await buttons(page)).toEqual(['Entrar com Google', 'Entrar sem conta (dev)'])
  await signInAsNewPlayer(page)

  await waitForScene(page, 'character')
  // Three steps (name and body, hair and skin, clothes): the first one goes on only with a name.
  await press(page, 'Corpo >')
  await press(page, 'Próximo')
  expect(await buttons(page)).toContain('Corpo >')
  // A click on the name field keeps its focus even if the page shifts under it (Phaser reports a moved canvas as a
  // resize) or a phone keyboard shrinks the window: the screen must not lay itself out again and drop the field.
  const field = page.locator('#game input')
  const viewport = page.viewportSize()!
  await field.click()
  await page.evaluate(() => (document.body.style.paddingTop = '1px'))
  await page.setViewportSize({ width: viewport.width, height: Math.round(viewport.height * KEYBOARD_LEFT_SHARE) })
  await page.waitForTimeout(CANVAS_MOVE_CHECK_MS)
  const characterName = `Zé ${Math.random().toString(36).slice(2, 8)}`
  await page.keyboard.type(characterName)
  await expect(field).toHaveValue(characterName)
  await page.evaluate(() => (document.body.style.paddingTop = ''))
  await page.setViewportSize(viewport)
  await press(page, 'Próximo')
  await press(page, 'Corte >')
  await press(page, 'Sortear')
  await press(page, 'Próximo')
  await press(page, 'Camisa >')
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
    await waitForScene(page, 'login')
    await signInAsNewPlayer(page)
    await waitForScene(page, 'character')
    expect(await offscreen()).toEqual([])
    const characterName = `Zé ${Math.random().toString(36).slice(2, 8)}`
    expect(await page.evaluate((name) => window.__ff2entry!.typeName(name), characterName)).toBe(true)
    for (const step of ['Próximo', 'Próximo']) {
      await press(page, step)
      expect(await offscreen()).toEqual([])
    }
    await press(page, 'Pronto')
    await signDeed(page)
    await checkRevealLayout(page)
    expect(await offscreen()).toEqual([])
    expect(errors).toEqual([])
  })
})

test('without the server the title says so in Portuguese, the loading hen leaves with the bar, and it offers to try again', async ({
  page,
}) => {
  // The game is online only: every call to the server fails as if it were down.
  await page.route('**/api/**', (route) => route.abort('connectionrefused'))
  await page.goto(ENTRY_URL)
  await waitForScene(page, 'title')

  const offline = 'Sem conexão.\nToque para tentar de novo.'
  const texts = () => page.evaluate(() => window.__ff2entry!.texts())

  // Once the game has loaded, the loading bar goes and the hen that walked on it goes with it (never left on air).
  await expect.poll(texts, { timeout: STEP_TIMEOUT_MS }).toContain('Toque para começar')
  await expect.poll(() => page.evaluate(() => window.__ff2entry!.hen()), { timeout: STEP_TIMEOUT_MS }).toBeNull()

  // The tap is taken once the game has loaded behind the bar; then the try shows "Conectando" and fails.
  await expect
    .poll(
      async () => {
        await tapScreen(page, 0.5)
        return (await texts()).some((text) => text.startsWith('Conectando') || text === offline)
      },
      { timeout: STEP_TIMEOUT_MS },
    )
    .toBe(true)
  await expect.poll(texts, { timeout: STEP_TIMEOUT_MS }).toContain(offline)
  expect(await scenes(page)).toEqual(['title'])

  // Back online, it tries again by itself (every few seconds) and goes on to the login without a tap.
  await page.unroute('**/api/**')
  await waitForScene(page, 'login')
})
