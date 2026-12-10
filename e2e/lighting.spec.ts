import { expect, test } from '@playwright/test'
import { openGame } from './game'

const NIGHT_AMBIENT = '#3e4f8e'

test('night darkens the farm to blue and lights the house, without console errors', async ({ page }) => {
  const errors = await openGame(page, 'debug&hora=22')
  const light = await page.evaluate(() => window.__ff2world!.lighting()!)
  expect(light).toMatchObject({ ambient: NIGHT_AMBIENT, lights: 1, shown: true })
  // The house stands by the spawn: its windows and lantern are on screen.
  expect(light.drawn).toBeGreaterThan(0)
  expect(errors).toEqual([])
})
