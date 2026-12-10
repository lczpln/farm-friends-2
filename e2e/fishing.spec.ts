import { expect, test, type Page } from '@playwright/test'
import { CAST_ENERGY, HOME_SPOT_BY_BIOME, type Biome } from '@ff2/shared'
import { FISHING_TEXT } from '../apps/client/src/constants/fishing'
import { api, bubbleOf, openGame, tapTile, walkTo } from './game'

const CAMERA_SETTLE_MS = 600
const BITE_TIMEOUT_MS = 15_000
const FIGHT_TIMEOUT_MS = 60_000
const CATCH_SHOWN_TIMEOUT_MS = 3_000

/**
 * Fishing at the farm's water (M6). The biome is drawn by the server: only a rio farm has water (a stream across the
 * yard, Lucas 2026-12-09), so on any other farm there is nothing to fish in. On a rio farm the farmer walks to the
 * bank, casts, hooks on the bite and plays the fight, tapped near each ring's target; landed or not, the server must
 * agree with the screen.
 */
test('casts into the stream, hooks on the bite and plays the rhythm fight to its end', async ({ page }) => {
  test.setTimeout(FIGHT_TIMEOUT_MS + BITE_TIMEOUT_MS)
  await openGame(page)
  const start = await api(page, () => window.__ff2!.fishing())
  if (HOME_SPOT_BY_BIOME[start.biome as Biome] !== 'rio') {
    expect(start.water).toBeNull()
    return
  }
  const bank = start.bank!
  await walkTo(page, bank.u, bank.v)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const before = await api(page, () => window.__ff2!.player())
  const water = (await api(page, () => window.__ff2!.fishing())).water!

  await tapTile(page, water.u, water.v)
  const fish = await bubbleOf(page, 'fish')
  await page.mouse.click(fish.x, fish.y)

  await page.waitForFunction(() => window.__ff2!.fishing().state === 'bite', null, { timeout: BITE_TIMEOUT_MS })
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.__ff2!.fishing().state !== 'bite')
  while ((await api(page, () => window.__ff2!.fishing().state)) === 'fighting') {
    const wait = await api(page, () => window.__ff2!.fishing().msToTarget)
    if (wait !== null && wait > 0) await page.waitForTimeout(wait)
    await page.keyboard.press('Space')
    await page.waitForTimeout(50)
  }
  await page.waitForFunction(() => window.__ff2!.fishing().state === 'idle', null, { timeout: FIGHT_TIMEOUT_MS })
  // A landed fish pops up over the farmer with its name and size for a moment before flying to the bag; an escape
  // shows its notice. Both are read in one wait, as they show, since either fades within seconds.
  const escapes = Object.values(FISHING_TEXT.escaped)
  const outcome = await page
    .waitForFunction(
      (escaped) => {
        const catchText = window.__ff2!.fishing().catchText
        const notice = window.__ff2!.noticeText()
        if (catchText) return { catchText, escape: null }
        return notice && escaped.includes(notice) ? { catchText: null, escape: notice } : null
      },
      escapes,
      { timeout: CATCH_SHOWN_TIMEOUT_MS },
    )
    .then((handle) => handle.jsonValue())
  if (!outcome) throw new Error('the fight ended with neither a catch nor an escape notice')
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)

  const after = await api(page, () => window.__ff2!.player())
  expect(after.energy).toBeLessThanOrEqual(before.energy - CAST_ENERGY + 1)
  const fishes = after.inventory.filter((stack) => stack.itemId.startsWith('peixe-'))
  if (fishes.length > 0) expect(outcome.catchText).toMatch(/cm/)
  else expect(escapes).toContain(outcome.escape)
  await expectNoticeInsideScreen(page)
})

/** Whatever notice shows (an escape, the album's first) sits inside the game's column. */
async function expectNoticeInsideScreen(page: Page): Promise<void> {
  const bounds = await api(page, () => window.__ff2!.noticeBounds())
  if (!bounds) return
  const screen = await api(page, () => window.__ff2!.screenSize())
  expect(bounds.left).toBeGreaterThanOrEqual(0)
  expect(bounds.right).toBeLessThanOrEqual(screen.width)
}
