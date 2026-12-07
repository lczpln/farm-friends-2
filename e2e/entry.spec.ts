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

  await waitForScene(page, 'farm-creation')
  for (let tap = 0; tap < MAX_DIALOG_TAPS; tap++) {
    if (await page.evaluate(() => window.__ff2entry!.typeName(''))) break
    await tapScreen(page, 0.95)
  }
  await press(page, 'Assinar')
  // An empty name is refused on the deed: still there.
  expect(await buttons(page)).toContain('Assinar')
  expect(await page.evaluate(() => window.__ff2entry!.typeName('Sítio Boa Vista'))).toBe(true)
  await press(page, 'Assinar')
  await press(page, 'Começar')
  await page.waitForFunction(() => window.__ff2?.ready === true, null, { timeout: STEP_TIMEOUT_MS })
  expect(errors).toEqual([])

  // Back on the title, a player with a farm goes straight in.
  await openTitle(page)
  await page.waitForFunction(() => window.__ff2?.ready === true, null, { timeout: STEP_TIMEOUT_MS })
  expect(await scenes(page)).toEqual(['farm'])
})
