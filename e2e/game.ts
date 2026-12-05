import type { Page } from '@playwright/test'

/** Opens the game with its debug API and waits until the farm is ready. Collects console errors. */
export async function openGame(page: Page, query = 'debug'): Promise<string[]> {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`/?${query}`)
  await page.waitForFunction(() => window.__ff2?.ready === true)
  return errors
}

export const position = (page: Page) => page.evaluate(() => window.__ff2!.position())

/** Walks to a ground point by the tap-to-walk path and waits until the character stops. */
export async function walkTo(page: Page, u: number, v: number): Promise<{ u: number; v: number }> {
  const started = await page.evaluate(([tu, tv]) => window.__ff2!.walkTo(tu!, tv!), [u, v])
  if (!started) throw new Error(`no path to ${u}, ${v}`)
  await page.waitForFunction(() => !window.__ff2!.isWalking(), null, { timeout: 20_000 })
  return position(page)
}
