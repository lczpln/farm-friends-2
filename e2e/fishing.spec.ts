import { expect, test, type Page } from '@playwright/test'
import { CAST_ENERGY, FIRST_CATCH_ENERGY, HOME_SPOT_BY_BIOME, sideWorkXp, type Biome } from '@ff2/shared'
import { XP_LABEL } from '../apps/client/src/constants/ui'
import { FISHING_TEXT } from '../apps/client/src/constants/fishing'
import { api, bubbleOf, cameraSettled, openGame, tapTile, walkTo } from './game'

const CATCH_SHOWN_TIMEOUT_MS = 3_000

/**
 * Fishing at the farm's water (M6). The biome is drawn by the server: only a rio farm has water (a stream across the
 * yard, Lucas 2026-12-09), so on any other farm there is nothing to fish in. On a rio farm the farmer walks to the
 * bank, casts, hooks on the bite and plays the fight, tapped near each ring's target; landed or not, the server must
 * agree with the screen. All of it feeds the one Nível (#404): a landed fish's "+N XP" rises and the medal fills.
 */
test('casts into the stream, hooks on the bite and plays the rhythm fight to its end', async ({ page }) => {
  await openGame(page)
  const start = await api(page, () => window.__ff2!.fishing())
  if (HOME_SPOT_BY_BIOME[start.biome as Biome] !== 'rio') {
    expect(start.water).toBeNull()
    return
  }
  const bank = start.bank!
  await walkTo(page, bank.u, bank.v)
  await cameraSettled(page)
  const before = await api(page, () => window.__ff2!.player())
  const water = (await api(page, () => window.__ff2!.fishing())).water!

  await tapTile(page, water.u, water.v)
  const fish = await bubbleOf(page, 'fish')
  await page.mouse.click(fish.x, fish.y)

  await page.waitForFunction(() => window.__ff2!.fishing().state === 'bite')
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.__ff2!.fishing().state !== 'bite')
  while ((await api(page, () => window.__ff2!.fishing().state)) === 'fighting') {
    const wait = await api(page, () => window.__ff2!.fishing().msToTarget)
    if (wait !== null && wait > 0) await page.waitForTimeout(wait)
    await page.keyboard.press('Space')
    await page.waitForTimeout(50)
  }
  await page.waitForFunction(() => window.__ff2!.fishing().state === 'idle')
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
  if (outcome.catchText) {
    // The first lambari of the album is worth the cast and the first catch: "+4 XP" at Nível 1, on the server's answer.
    const xp = Math.floor(sideWorkXp(before.level, CAST_ENERGY) + sideWorkXp(before.level, FIRST_CATCH_ENERGY))
    await page.waitForFunction((text) => window.__ff2!.floatingTexts().includes(text), XP_LABEL.text(xp))
  }
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)

  const after = await api(page, () => window.__ff2!.player())
  expect(after.energy).toBeLessThanOrEqual(before.energy - CAST_ENERGY + 1)
  expect(after.level * 1e6 + after.xp).toBeGreaterThan(before.level * 1e6 + before.xp)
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
