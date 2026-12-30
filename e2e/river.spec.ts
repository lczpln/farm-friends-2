import { expect, type Page } from '@playwright/test'
import { FISH, RIVER_NAME, RIVER_SPOT, spotOf } from '@ff2/shared'
import { cameraSettled, FISH_SIZE, goThroughGate, openGame, readyAfterWalk, sceneIs, startingAt, walkTo } from './game'
import { signUp, test } from './online'

/** The bridge at the farm's top edge (tools/make-farm-map.ts): a step before it and its door's end. */
const BRIDGE = { near: [16.5, 2.6], door: [16.5, 0.5] } as const
/** Both anglers start with the bridge repaired, at the Nível the river opens. */
const RIVER_START = `${startingAt(BRIDGE.near[0], BRIDGE.near[1])}&consertos=ponte:1&nivel=${spotOf(RIVER_SPOT).level}`
/** Two rivers drawn at once are slow on the CI runner's software WebGL, and a slow frame makes a late tap: small views. */
const ANGLER_VIEWPORT = { width: 360, height: 640 }
const RIVER_TEST_TIMEOUT_MS = 240_000
/** A fight can still be lost: cast again until a fish lands, a few times at most. */
const CASTS_FOR_A_CATCH = 4
/** A landed fish's label shows within this long of the fight's end (it rises first), while the reel is answered. */
const CATCH_SHOWN_MS = 4_000

test('online: over the repaired bridge to the Rio da estrada, where a catch shows over the angler for everyone (#275)', async ({
  page,
  newFarmer,
}) => {
  test.setTimeout(RIVER_TEST_TIMEOUT_MS)
  const tag = Math.random().toString(36).slice(2, 6)
  const lu = await signUp(page, `Rio${tag}`, `Sitio Rio ${tag}`, 'campo')
  await lu.setViewportSize(ANGLER_VIEWPORT)
  const luErrors = await openGame(lu, RIVER_START)
  await crossToTheRiver(lu)
  const bia = await newFarmer(`Bia${tag}`, `Sitio Bia ${tag}`, 'campo')
  await bia.setViewportSize(ANGLER_VIEWPORT)
  const biaErrors = await openGame(bia, RIVER_START)
  await crossToTheRiver(bia)
  await lu.waitForFunction(() => window.__ff2world!.otherPlayers().length === 1)

  const bank = (await lu.evaluate(() => window.__ff2world!.riverFishing()))!.bank!
  await walkTo(lu, bank.u, bank.v)
  await cameraSettled(lu)
  // Bia sees Lu's line fight a fish, then what Lu lands over Lu's head: watched from before the cast, as both are short.
  const fightSeenByBia = bia.waitForFunction(() => window.__ff2world!.riverFishing()!.others.phases[0] === 'fighting')
  const seenByBia = bia.waitForFunction(() => window.__ff2world!.riverFishing()!.others.catches[0])
  let landed: string | null = null
  for (let cast = 0; cast < CASTS_FOR_A_CATCH && !landed; cast++) {
    landed = await castAndPlay(lu, cast === 0)
    // The rod stays in hand for the next cast, as at home (Lucas 2026-12-30).
    await lu.waitForFunction(() => window.__ff2world!.riverFishing()!.rodHeld)
  }
  expect(landed).toMatch(FISH_SIZE)
  expect(FISH.some((fish) => fish.spots[RIVER_SPOT] && landed!.startsWith(`${fish.name},`))).toBe(true)
  await fightSeenByBia
  expect(await (await seenByBia).jsonValue()).toBe(landed)
  await castAgainThenPutTheRodAway(lu)
  expect(luErrors).toEqual([])
  expect(biaErrors).toEqual([])
})

async function crossToTheRiver(page: Page): Promise<void> {
  await goThroughGate(page, BRIDGE.near, BRIDGE.door)
  await sceneIs(page, 'rio-estrada')
  await page.waitForFunction((name) => window.__ff2world!.placeSigns().some((sign) => sign.label === name), RIVER_NAME)
  await readyAfterWalk(page)
}

async function tapTheWater(page: Page): Promise<void> {
  const water = (await page.evaluate(() => window.__ff2world!.riverFishing()))!.water!
  const at = await page.evaluate(([u, v]) => window.__ff2world!.tileToPage(u!, v!), [water.u, water.v])
  await page.mouse.click(at.x, at.y)
}

/** With the rod in hand a tap on the water casts with no bubbles; the bite is let go, and a tap on the bank stows it. */
async function castAgainThenPutTheRodAway(page: Page): Promise<void> {
  await tapTheWater(page)
  await page.waitForFunction(() => window.__ff2world!.riverFishing()!.state !== 'idle')
  await page.waitForFunction(() => window.__ff2world!.riverFishing()!.rodHeld)
  const { bank } = (await page.evaluate(() => window.__ff2world!.riverFishing()))!
  const at = await page.evaluate(([u, v]) => window.__ff2world!.tileToPage(u!, v!), [bank!.u, bank!.v])
  await page.mouse.click(at.x, at.y)
  await page.waitForFunction(() => !window.__ff2world!.riverFishing()!.rodHeld)
  expect(await page.evaluate(() => window.__ff2world!.bubbleActions())).toEqual([])
}

/**
 * Taps the water and plays the fight; the catch's text, or null. The first cast picks Pescar and hears Ana's lesson, the
 * next ones have the rod in hand already.
 */
async function castAndPlay(page: Page, first: boolean): Promise<string | null> {
  await tapTheWater(page)
  if (first) {
    await page.waitForFunction(() => window.__ff2world!.bubbleActions().includes('fish'))
    const fish = await page.evaluate(() => {
      const index = window.__ff2world!.bubbleActions().indexOf('fish')
      return window.__ff2world!.bubblesOnPage()[index]!
    })
    await page.mouse.click(fish.x, fish.y)
    await readLesson(page)
  }
  return page.evaluate(async (catchShownMs) => {
    const nextFrame = () => new Promise(requestAnimationFrame)
    const pressSpace = () => {
      for (const type of ['keydown', 'keyup'])
        window.dispatchEvent(new KeyboardEvent(type, { key: ' ', code: 'Space', keyCode: 32, bubbles: true }))
    }
    const fishing = () => window.__ff2world!.riverFishing()!
    while (fishing().state === 'idle') await nextFrame()
    while (fishing().state !== 'bite') {
      if (fishing().state === 'idle') return null
      await nextFrame()
    }
    pressSpace()
    await nextFrame()
    // A tap counts at the time of the frame it lands on: take the frame nearest the target, not the first one past it.
    let tapped = false
    let frameAt = performance.now()
    while (fishing().state === 'fighting') {
      const halfFrameMs = (performance.now() - frameAt) / 2
      frameAt = performance.now()
      const wait = fishing().msToTarget!
      if (wait > halfFrameMs) tapped = false
      else if (!tapped) {
        pressSpace()
        tapped = true
      }
      await nextFrame()
    }
    // The landed fish rises, then shows its name and size for a moment; an escape never shows one.
    const until = performance.now() + catchShownMs
    while (performance.now() < until) {
      const { catchText } = fishing()
      if (catchText) return catchText
      await nextFrame()
    }
    return null
  }, CATCH_SHOWN_MS)
}

/** Ana's lesson on the very first cast: tap through her lines; the cast follows the last. */
async function readLesson(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__ff2world!.riverFishing()!.state === 'intro')
  for (const ending of ['sobrinha do tio Cedinho.', 'campeã de pesca da vila!', 'Ela tava lá!']) {
    await page.waitForFunction((end) => window.__ff2entry!.texts().some((text) => text.endsWith(end)), ending)
    const { dialogs, screen } = await page.evaluate(() => window.__ff2entry!.layout())
    const box = dialogs[0]!
    const canvas = (await page.locator('canvas').boundingBox())!
    await page.mouse.click(
      canvas.x + ((box.x + box.width / 2) * canvas.width) / screen.width,
      canvas.y + ((box.y + box.height / 2) * canvas.height) / screen.height,
    )
  }
}
