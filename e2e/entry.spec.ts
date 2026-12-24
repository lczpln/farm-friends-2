import { expect, test, type Page } from '@playwright/test'
import type { ScreenRect } from '../apps/client/src/debug/entryDebugApi'
import { E2E_HOUR } from './game'

/** ?entrada shows the entry screens even with the debug API on (?debug alone goes straight to the farm). */
const ENTRY_URL = `/?debug&entrada&${E2E_HOUR}`
/** Taps on the speech box (bottom of the screen) until the deed's field shows. */
const MAX_DIALOG_TAPS = 20
/** Phaser checks the canvas's place on the page every 500 ms (ScaleManager.resizeInterval); wait past one check. */
const CANVAS_MOVE_CHECK_MS = 1_200
/** The share of the window a phone keyboard leaves above it. */
const KEYBOARD_LEFT_SHARE = 0.55

const scenes = (page: Page) => page.evaluate(() => window.__ff2entry!.scenes())
const buttons = (page: Page) => page.evaluate(() => window.__ff2entry!.buttons())

async function waitForScene(page: Page, key: string): Promise<void> {
  await expect.poll(() => scenes(page)).toContain(key)
}

async function press(page: Page, label: string): Promise<void> {
  await expect.poll(() => buttons(page)).toContain(label)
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
  let covered = false
  await expect
    .poll(async () => {
      const layout = await page.evaluate(() => window.__ff2entry!.layout())
      for (const button of layout.buttons) for (const box of layout.dialogs) covered ||= overlaps(button.rect, box)
      // Only tap while the dialog box is actually on screen: once it closes, "Começar" pops into the freed space
      // (after startGuardMs), so tapping a stale dialog rect on a short screen could click "Começar" and leave the scene.
      if (layout.dialogs[0]) await tapRect(page, layout.dialogs[0])
      return layout.buttons.map((button) => button.label)
    })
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
  await page.waitForFunction(() => window.__ff2entry?.scenes().some((key) => key !== 'boot' && key !== 'title'))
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
  const errors = await openTitle(page)
  await waitForScene(page, 'login')
  // The login keeps the title's opening picture, the page's own too (it fills a lying tablet's sides).
  await expect(page.locator('#splash')).toBeVisible()
  expect(await buttons(page)).toEqual(['Entrar com Google', 'Entrar sem conta (dev)'])
  await signInAsNewPlayer(page)

  await waitForScene(page, 'character')
  await expect(page.locator('#splash')).toBeHidden()
  // Three steps (name and body, hair and skin, clothes): the first one goes on only with a name.
  await press(page, 'Mulher')
  await press(page, 'Próximo')
  expect(await buttons(page)).toContain('Mulher')
  expect(await page.evaluate(() => window.__ff2entry!.texts())).toContain('Escreva seu nome')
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
  await press(page, 'Corte: Topete')
  await press(page, 'Sortear')
  await press(page, 'Próximo')
  await press(page, 'Camisa: azul')
  // A name somebody else took is only known on saving: the player is sent back to the field, which says so.
  await page.route('**/api/profile/character', (route) =>
    route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'nome-em-uso' }) }),
  )
  await press(page, 'Pronto')
  await expect.poll(() => page.evaluate(() => window.__ff2entry!.texts())).toContain('Esse nome já tem dono')
  await expect(field).toHaveValue(characterName)
  await page.unroute('**/api/profile/character')
  expect(errors.splice(0)).toEqual([expect.stringContaining('409')])
  await press(page, 'Próximo')
  await press(page, 'Próximo')
  await press(page, 'Pronto')

  await signDeed(page)
  await checkRevealLayout(page)
  await press(page, 'Começar')
  await page.waitForFunction(() => window.__ff2?.ready === true)
  expect(errors).toEqual([])

  // A returning player needs no tap. Hold the first join to inspect the in-between state.
  let joins = 0
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/rooms/farm', async (route) => {
    if (++joins === 1) {
      await held
      return route.abort('connectionrefused')
    }
    await route.continue()
  })
  await openTitle(page)
  await expect
    .poll(() => page.evaluate(() => window.__ff2entry!.texts()))
    .toContainEqual(expect.stringMatching(/^Entrando na fazenda/))
  expect(joins).toBe(1)
  expect(await page.evaluate(() => window.__ff2entry!.hen())).not.toBeNull()
  expect(await page.evaluate(() => window.__ff2?.ready)).not.toBe(true)
  release()
  await page.waitForFunction(() => window.__ff2?.ready === true)
  expect(joins).toBe(2)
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
    await press(page, 'Mulher')
    await press(page, 'Próximo')
    await press(page, 'Pele: escura')
    await press(page, 'Cor: loiro')
    expect(await offscreen()).toEqual([])
    await press(page, 'Próximo')
    await press(page, 'Camisa: Alças')
    await press(page, 'Camisa: lilas')
    await press(page, 'Calça')
    await press(page, 'Calça: Saia')
    await press(page, 'Botas')
    await press(page, 'Botas: claras')
    await press(page, 'Chapéu')
    await press(page, 'Chapéu: Sem')
    expect(await offscreen()).toEqual([])
    await press(page, 'Pronto')
    await signDeed(page)
    const profile = await page.request.get('/api/profile')
    expect((await profile.json()).character).toMatchObject({
      body: 'mulher',
      tone: 'escura',
      wearing: expect.arrayContaining([
        { item: 'cabelo-longo', variant: 'loiro' },
        { item: 'blusa-alca', variant: 'lilas' },
        { item: 'saia' },
        { item: 'botas', variant: 'claras' },
      ]),
    })
    await checkRevealLayout(page)
    expect(await offscreen()).toEqual([])
    expect(errors).toEqual([])
  })
})

test('without the server the title says so in Portuguese, keeps the loading hen on the bar, and it offers to try again', async ({
  page,
}) => {
  // The game is online only: every call to the server fails as if it were down.
  await page.route('**/api/**', (route) => route.abort('connectionrefused'))
  await page.goto(ENTRY_URL)
  await waitForScene(page, 'title')

  const offline = 'Sem conexão'
  const texts = () => page.evaluate(() => window.__ff2entry!.texts())

  await expect.poll(texts).toContain(offline)
  expect(await page.evaluate(() => window.__ff2entry!.hen())).not.toBeNull()
  await expect.poll(texts).toEqual(expect.arrayContaining(['Conecte-se para jogar.', 'Tentar de novo']))
  expect(await scenes(page)).toEqual(['title'])

  // Back online, it tries again by itself (every few seconds) and goes on to the login without a tap.
  await page.unroute('**/api/**')
  await waitForScene(page, 'login')
})
