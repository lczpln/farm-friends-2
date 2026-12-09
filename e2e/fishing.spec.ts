import { expect, test, type Page } from '@playwright/test'
import { CAST_ENERGY, FARM_REFUSAL, HOME_SPOT_BY_BIOME, type Biome } from '@ff2/shared'
import { FISHING_TEXT } from '../apps/client/src/constants/fishing'
import { api, bubbleOf, openGame, tapTile, walkTo } from './game'

const CAMERA_SETTLE_MS = 600
const BITE_TIMEOUT_MS = 15_000
const FIGHT_TIMEOUT_MS = 60_000
const CATCH_SHOWN_TIMEOUT_MS = 3_000

/**
 * Fishing at the farm's pond (M6). The biome is drawn by the server, so a fresh dev farm may have no water of its
 * own yet (campo) or not the pesca level for it (serra, mata): then the refusal is checked; a rio farm plays a whole
 * bite. The fight is tapped near each ring's target; landed or not, the server must agree with the screen.
 */
test('casts at the pond, hooks on the bite and plays the rhythm fight to its end', async ({ page }) => {
  test.setTimeout(FIGHT_TIMEOUT_MS + BITE_TIMEOUT_MS)
  await openGame(page)
  const start = await api(page, () => window.__ff2!.fishing())
  const pond = start.pond!
  await walkTo(page, pond.u + 2.5, pond.v)
  await page.waitForTimeout(CAMERA_SETTLE_MS)
  const before = await api(page, () => window.__ff2!.player())

  await tapTile(page, pond.u, pond.v)
  const fish = await bubbleOf(page, 'fish')
  await page.mouse.click(fish.x, fish.y)

  const biome = start.biome as Biome
  if (HOME_SPOT_BY_BIOME[biome] !== 'rio') {
    const refusal = HOME_SPOT_BY_BIOME[biome] ? FARM_REFUSAL.pescaTooLow : FARM_REFUSAL.noWater
    await expect.poll(() => api(page, () => window.__ff2!.noticeText())).toBe(FISHING_TEXT.refused[refusal])
    expect((await api(page, () => window.__ff2!.player())).energy).toBe(before.energy)
    return
  }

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
  // A landed fish pops up over the farmer with its name and size for a moment before flying to the bag.
  const catchText = await page
    .waitForFunction(() => window.__ff2!.fishing().catchText, null, { timeout: CATCH_SHOWN_TIMEOUT_MS })
    .then((handle) => handle.jsonValue() as Promise<string>)
    .catch(() => null)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)

  const after = await api(page, () => window.__ff2!.player())
  expect(after.energy).toBeLessThanOrEqual(before.energy - CAST_ENERGY + 1)
  const fishes = after.inventory.filter((stack) => stack.itemId.startsWith('peixe-'))
  if (fishes.length > 0) {
    expect(catchText).toMatch(/cm/)
  } else {
    expect(catchText).toBeNull()
    expect(Object.values(FISHING_TEXT.escaped)).toContain(await api(page, () => window.__ff2!.noticeText()))
  }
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
