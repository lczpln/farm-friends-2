import { expect, test, type Page } from '@playwright/test'
import { CAST_ENERGY, catchXp, FISH, fishItemId, sideWorkXp, type Biome } from '@ff2/shared'
import { XP_LABEL } from '../apps/client/src/constants/ui'
import { FISHING_TEXT } from '../apps/client/src/constants/fishing'
import {
  api,
  bubbleOf,
  cameraSettled,
  freezeGame,
  openGame,
  PHONE_TAG,
  stillOnPage,
  tapTile,
  tileOnPage,
  unfreezeGame,
  walkTo,
} from './game'
import { signUp } from './online'

const CATCH_SHOWN_TIMEOUT_MS = 3_000

/** How far the held clock goes back at each reading: ClockSync drops a reply that came before its question. */
const HELD_CLOCK_STEP_MS = 0.001

test('the campo farm has no fishing water', async ({ page }) => {
  await fishingFarm(page, 'campo')
  const errors = await openGame(page)
  expect(await api(page, () => window.__ff2!.fishing())).toMatchObject({ biome: 'campo', water: null })
  expect(errors).toEqual([])
})

test('casts into the stream, hooks on the bite and plays the rhythm fight to its end', async ({ page }) => {
  await fishingFarm(page, 'rio')
  const errors = await openGame(page)
  const start = await api(page, () => window.__ff2!.fishing())
  expect(start.biome).toBe('rio')
  const bank = start.bank!
  await walkTo(page, bank.u, bank.v)
  await cameraSettled(page)
  const before = await api(page, () => window.__ff2!.player())
  const water = (await api(page, () => window.__ff2!.fishing())).water!

  await tapTile(page, water.u, water.v)
  const fish = await bubbleOf(page, 'fish')
  await page.mouse.click(fish.x, fish.y)
  const cast = await readIntroduction(page, ({ x, y }) => page.mouse.click(x, y))
  await cast()

  // React on the frame with the bite/ring, without a Playwright round trip or a wall-clock sleep per beat.
  // Phaser handles the same Space key events as in play. The server still replays every tap.
  await page.evaluate(async () => {
    const nextFrame = () => new Promise(requestAnimationFrame)
    const pressSpace = () => {
      for (const type of ['keydown', 'keyup']) {
        window.dispatchEvent(new KeyboardEvent(type, { key: ' ', code: 'Space', keyCode: 32, bubbles: true }))
      }
    }
    const fishing = () => window.__ff2!.fishing()
    // The click can still be queued for the first input frame. Once the cast starts, idle means a lost bite.
    let state = fishing().state
    while (state === 'idle') {
      await nextFrame()
      state = fishing().state
    }
    while (state !== 'bite') {
      if (state === 'idle') throw new Error('The cast ended before the bite')
      await nextFrame()
      state = fishing().state
    }
    pressSpace()
    await nextFrame()
    if (fishing().state !== 'fighting') throw new Error('The bite did not start a fight')
    let tapped = false
    while (fishing().state === 'fighting') {
      const wait = fishing().msToTarget!
      if (wait > 0) tapped = false
      else if (!tapped) {
        pressSpace()
        tapped = true
      }
      await nextFrame()
    }
  })
  await page.waitForFunction(() => window.__ff2!.fishing().state === 'idle')
  // A landed fish pops up over the farmer with its name and size for a moment before flying to the bag; an escape
  // shows its notice. Both are read in one wait, as they show, since either fades within seconds.
  const escapes = [...Object.values(FISHING_TEXT.escaped), ...FISH.map((f) => FISHING_TEXT.gotAway(f.article, f.name))]
  const outcome = await page
    .waitForFunction(
      (escaped) => {
        const { catchText, escapeText, stars } = window.__ff2!.fishing()
        const notice = escapeText ?? window.__ff2!.noticeText()
        if (catchText) return { catchText, escape: null, stars }
        return notice && escaped.includes(notice) ? { catchText: null, escape: notice, stars } : null
      },
      escapes,
      { timeout: CATCH_SHOWN_TIMEOUT_MS },
    )
    .then((handle) => handle.jsonValue())
  if (!outcome) throw new Error('the fight ended with neither a catch nor an escape notice')
  const caught = FISH.find((fish) => outcome.catchText?.startsWith(`${fish.name},`))
  if (outcome.catchText) {
    if (!caught) throw new Error(`Unknown catch: ${outcome.catchText}`)
    expect(outcome.catchText).toMatch(/, \d+ cm$/)
    // A fresh album always earns the first-catch bonus, plus the species' difficulty bonus.
    const xp = Math.floor(sideWorkXp(before.level, CAST_ENERGY) + catchXp(before.level, caught.difficulty, true))
    await page.waitForFunction((text) => window.__ff2!.floatingTexts().includes(text), XP_LABEL.text(xp))
  }
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)

  const after = await api(page, () => window.__ff2!.player())
  expect(after.energy).toBeLessThanOrEqual(before.energy - CAST_ENERGY + 1)
  expect(after.level * 1e6 + after.xp).toBeGreaterThan(before.level * 1e6 + before.xp)
  const fishes = after.inventory.filter((stack) => stack.itemId.startsWith('peixe-'))
  expect(fishes.map((stack) => stack.itemId)).toEqual(caught ? [fishItemId(caught)] : [])
  if (!caught) expect(escapes).toContain(outcome.escape)
  expect(outcome.stars).toBe(fishes[0]?.quality ?? 0)
  expect(errors).toEqual([])
  await expectNoticeInsideScreen(page)
  await page.waitForFunction(() => window.__ff2!.toolInHand() === 'fish')

  // Recast with the same rod, hook, then let the bar drain. Count the leap in the browser
  // so a slow round trip cannot lose the first 300 ms of the escape.
  await tapTile(page, water.u, water.v)
  const escaped = await page.evaluate(async () => {
    const nextFrame = () => new Promise(requestAnimationFrame)
    const fishing = () => window.__ff2!.fishing()
    while (fishing().state === 'idle') await nextFrame()
    while (fishing().state !== 'bite') {
      if (fishing().state === 'idle') throw new Error('Lost the second bite')
      await nextFrame()
    }
    for (const type of ['keydown', 'keyup'])
      window.dispatchEvent(new KeyboardEvent(type, { key: ' ', code: 'Space', keyCode: 32, bubbles: true }))
    let leaps = 0,
      up = false,
      text: string | null = null
    do {
      await nextFrame()
      const frame = fishing()
      if (frame.leaping && !up) leaps++
      up = frame.leaping
      if (frame.escapeText) text = frame.escapeText
    } while (fishing().state !== 'idle' || fishing().escapeText)
    return { leaps, text }
  })
  expect(escaped.leaps).toBe(1)
  expect(FISH.map((f) => FISHING_TEXT.gotAway(f.article, f.name))).toContain(escaped.text)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  expect((await api(page, () => window.__ff2!.player())).inventory).toEqual(after.inventory)
  expect(errors).toEqual([])
})

async function fishingFarm(page: Page, biome: Biome): Promise<void> {
  const name = `Pesca${Math.random().toString(36).slice(2, 8)}`
  await signUp(page, name, `Sitio ${name}`, biome)
}

test(
  'keeps the rod after a miss, recasts once per tap and stows with the check or on land',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    await fishingFarm(page, 'rio')
    const errors = await openGame(page)
    const bank = (await api(page, () => window.__ff2!.fishing())).bank!
    await walkTo(page, bank.u, bank.v)
    await cameraSettled(page)
    const water = (await api(page, () => window.__ff2!.fishing())).water!
    const tap = ({ x, y }: { x: number; y: number }) => (isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
    const tapWater = async () => tap(await tileOnPage(page, water.u, water.v))
    const cost = `-${CAST_ENERGY}`
    let firstCast = true
    const miss = async () => {
      const labels = await page.waitForFunction((cost) => {
        const shown = window.__ff2!.floatingTexts().filter((t) => t === cost)
        return shown.length ? shown.length : null
      }, cost)
      expect(await labels.jsonValue()).toBe(1)
      const { dialogs, screen } = await page.evaluate(() => window.__ff2entry!.layout())
      if (firstCast) {
        firstCast = false
        expect(dialogs).toHaveLength(1)
        expect(await page.evaluate(() => window.__ff2entry!.texts())).toContain('Ana:')
        // Hurry Ana on the paper. This must not hook early, even on touch screens.
        const box = dialogs[0]!
        const canvas = (await page.locator('canvas').boundingBox())!
        await tap({
          x: canvas.x + ((box.x + box.width / 2) * canvas.width) / screen.width,
          y: canvas.y + ((box.y + box.height / 2) * canvas.height) / screen.height,
        })
      } else expect(dialogs).toEqual([])
      expect(await api(page, () => window.__ff2!.fishing().state)).toBe('waiting')
      expect(await api(page, () => window.__ff2!.doneButtonOnPage())).toBeNull()
      // An early tap loses the fish. Holding past the old 300 ms guard must not cast on release.
      const point = await tileOnPage(page, water.u, water.v)
      // Input can be queued for a later frame. Capture the notice on the first idle frame,
      // independently of when Playwright returns from the long press.
      const [missed] = await Promise.all([
        page.waitForFunction(() => {
          const game = window.__ff2!
          return game.fishing().state === 'idle' ? { notice: game.noticeText() } : null
        }),
        isMobile ? tap(point) : page.mouse.click(point.x, point.y, { delay: 400 }),
      ])
      expect(await missed.jsonValue()).toEqual({ notice: FISHING_TEXT.escaped.early })
    }
    const castAndMiss = async (cast: () => Promise<void>) => {
      // Let the previous escape notice finish fading before stopping the tween clock.
      await page.waitForFunction((text) => window.__ff2!.noticeText() !== text, FISHING_TEXT.escaped.early)
      // Freezing the scene alone stops the bite animation, but tap() still reads Date.now() to score
      // the hook. Hold that clock at each cast too, keeping the 400 ms press and socket replies live.
      // It creeps back a hair per reading: on a clock that stands still, a clock sync reply seems to take 0 ms, the
      // best there is, and leaves the game's time ahead by the whole hold, so the next early tap hooks a fish instead.
      const realNow = await page.evaluateHandle((step) => {
        const now = Date.now
        let held = now()
        Date.now = () => (held -= step)
        return now
      }, HELD_CLOCK_STEP_MS)
      await freezeGame(page)
      try {
        await cast()
        await miss()
      } finally {
        await realNow.evaluate((now) => {
          Date.now = now
        })
        await realNow.dispose()
        await unfreezeGame(page)
      }
      await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
      expect(await api(page, () => window.__ff2!.toolInHand())).toBe('fish')
      expect(await api(page, () => window.__ff2!.fishing().state)).toBe('idle')
      expect(await api(page, () => window.__ff2!.bubbleOptions())).toEqual([])
      await page.waitForFunction((cost) => !window.__ff2!.floatingTexts().includes(cost), cost)
    }
    const start = async () => {
      await tapWater()
      const fish = await bubbleOf(page, 'fish')
      if (firstCast) {
        // Read on the live clock. The last tap starts the cast, so freeze only for that tap.
        await tap(fish)
        await castAndMiss(await readIntroduction(page, tap))
      } else await castAndMiss(() => tap(fish))
    }
    await start()
    await castAndMiss(tapWater)
    const check = await stillOnPage(page, () => api(page, () => window.__ff2!.doneButtonOnPage()!))
    await tap(check)
    await page.waitForFunction(() => window.__ff2!.doneButtonOnPage() === null)
    await start()
    await tap(await tileOnPage(page, bank.u, bank.v))
    await page.waitForFunction(() => window.__ff2!.doneButtonOnPage() === null)
    expect(await api(page, () => window.__ff2!.bubbleOptions())).toEqual([])
    await tapWater()
    expect(await bubbleOf(page, 'fish')).toBeDefined()
    expect(errors).toEqual([])
  },
)

/** Read Ana's first lesson without spending energy. Return the tap that actually casts. */
async function readIntroduction(page: Page, tap: (point: { x: number; y: number }) => Promise<void>) {
  await page.waitForFunction(() => window.__ff2!.fishing().state === 'intro')
  const energy = await api(page, () => window.__ff2!.player().energy)
  const advance = async () => {
    const { dialogs, screen } = await page.evaluate(() => window.__ff2entry!.layout())
    expect(dialogs).toHaveLength(1)
    const box = dialogs[0]!
    const canvas = (await page.locator('canvas').boundingBox())!
    await tap({
      x: canvas.x + ((box.x + box.width / 2) * canvas.width) / screen.width,
      y: canvas.y + ((box.y + box.height / 2) * canvas.height) / screen.height,
    })
  }
  for (const ending of ['sobrinha do tio Cedinho.', 'campeã de pesca da vila!', 'Ela tava lá!']) {
    await page.waitForFunction((end) => window.__ff2entry!.texts().some((text) => text.endsWith(end)), ending)
    expect(await api(page, () => window.__ff2!.fishing().state)).toBe('intro')
    expect((await api(page, () => window.__ff2!.player())).energy).toBe(energy)
    if (ending !== 'Ela tava lá!') await advance()
  }
  return advance
}

/** Whatever notice shows (an escape, the album's first) sits inside the game's column. */
async function expectNoticeInsideScreen(page: Page): Promise<void> {
  const bounds = await api(page, () => window.__ff2!.noticeBounds())
  if (!bounds) return
  const screen = await api(page, () => window.__ff2!.screenSize())
  expect(bounds.left).toBeGreaterThanOrEqual(0)
  expect(bounds.right).toBeLessThanOrEqual(screen.width)
}
