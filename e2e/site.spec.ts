import { BIOMES, BIOME_TEXT } from '@ff2/shared'
import { expect, test } from '@playwright/test'
import { SITE_PREVIEW_PORT } from '../playwright.config'

const SITE_URL = `http://localhost:${SITE_PREVIEW_PORT}/`
/** The game's address when VITE_GAME_URL is not set (apps/site/src/constants.ts). */
const DEFAULT_GAME_PATH = '/jogar/'

test('the landing site shows the biome cards, the icons and a way into the game', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(SITE_URL)

  // The names are drawn with the game's bitmap font; the heading keeps the text as its label.
  await expect(page.locator('.bioma h3 canvas')).toHaveCount(BIOMES.length)
  const names = await page
    .locator('.bioma h3')
    .evaluateAll((headings) => headings.map((h) => h.getAttribute('aria-label')))
  expect(names).toEqual(BIOMES.map((biome) => BIOME_TEXT[biome].name))
  for (const link of await page.locator('[data-jogar]').all()) {
    await expect(link).toHaveAttribute('href', DEFAULT_GAME_PATH)
  }

  // Every picture loaded and is drawn (layout width: the intro animations scale the chip) at a whole number of screen px per art px.
  const pictures = await page.locator('img[data-arte]').evaluateAll((images) =>
    (images as HTMLImageElement[]).map((image) => ({
      src: image.src,
      scale: image.offsetWidth / image.naturalWidth,
    })),
  )
  expect(pictures.length).toBeGreaterThan(0)
  for (const picture of pictures) expect(Number.isInteger(picture.scale) && picture.scale > 0, picture.src).toBe(true)

  // The icons found their place in the sheet (the first icon sits at 0,0, so check a later one).
  await expect(page.locator('[data-icone="cesta"]')).not.toHaveCSS('background-position', '0px 0px')
  expect(errors).toEqual([])
})
