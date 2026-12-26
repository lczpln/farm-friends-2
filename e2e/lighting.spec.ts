import { expect, test } from '@playwright/test'
import { openGame } from './game'

const FULL_MOON_AMBIENT = '#6a8ad8'

test('night darkens the farm to blue and lights the house, without console errors', async ({ page }) => {
  const errors = await openGame(page, 'debug&hora=22&lua=cheia&tempo=limpo')
  const light = await page.evaluate(() => window.__ff2world!.lighting()!)
  expect(light).toMatchObject({ ambient: FULL_MOON_AMBIENT, moonlight: 1, lights: 1, shown: true })
  // The house stands by the spawn: its windows and lantern are on screen.
  expect(light.drawn).toBeGreaterThan(1)
  expect(errors).toEqual([])
})
