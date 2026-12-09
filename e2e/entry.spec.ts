import { expect, test, type Page } from '@playwright/test'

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

test('a new player goes from the title through login, character and farm creation into the farm', async ({ page }) => {
  const errors = await openTitle(page)
  await waitForScene(page, 'login')
  // The checks play a dev-login build; Google's page is out of reach, so a fresh dev player signs in.
  expect(await buttons(page)).toEqual(['Entrar com Google', 'Entrar sem conta (dev)'])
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

  await waitForScene(page, 'character')
  await press(page, 'Corpo >')
  await press(page, 'Camisa >')
  await press(page, 'Pronto')
  // Without a name the character is not saved.
  expect(await scenes(page)).toContain('character')
  const characterName = `Zé ${Math.random().toString(36).slice(2, 8)}`
  expect(await page.evaluate((name) => window.__ff2entry!.typeName(name), characterName)).toBe(true)
  await press(page, 'Pronto')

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
  await press(page, 'Assinar')
  await press(page, 'Começar')
  await page.waitForFunction(() => window.__ff2?.ready === true, null, { timeout: STEP_TIMEOUT_MS })
  expect(errors).toEqual([])

  // Back on the title, a player with a farm goes straight in.
  await openTitle(page)
  await page.waitForFunction(() => window.__ff2?.ready === true, null, { timeout: STEP_TIMEOUT_MS })
  expect(await scenes(page)).toEqual(['farm'])
})

test('without the server the title says so in Portuguese and offers to try again', async ({ page }) => {
  // The game is online only: every call to the server fails as if it were down.
  await page.route('**/api/**', (route) => route.abort('connectionrefused'))
  await page.goto(ENTRY_URL)
  await waitForScene(page, 'title')
  const offline = 'Sem conexão.\nToque para tentar de novo.'
  const texts = () => page.evaluate(() => window.__ff2entry!.texts())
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
