import { COOKING_STEPS } from '@ff2/shared'
import { expect, test, type Page } from '@playwright/test'
import { PNG } from 'pngjs'
import { JAR_TEXT } from '../apps/client/src/constants/porchJar'
import {
  PHONE_TAG,
  api,
  bubbleOf,
  cameraSettled,
  openGame,
  position,
  startingAt,
  stillOnPage,
  tileOnPage,
  walkTo,
} from './game'

/** The camera has arrived when the player is within this share of the canvas from its centre. */
const CENTRED_SHARE = 0.05
/** A drag across the whole canvas starts and ends this far inside its edges (CSS px). */
const PIN_DRAG_INSET_PX = 4
/** A drag inside the house, each way (CSS px). */
const ROOM_DRAG_PX = 60
/** How far from the pin a drag that ends on it starts (CSS px). */
const PIN_DROP_DRAG_PX = 120
/** Half the side of the picture taken of the pin's middle, and the colours its head must show beyond plain paper. */
const PIN_PORTRAIT_CLIP_PX = 8
const PIN_PORTRAIT_MIN_COLOURS = 8
const TWO_FINGER_DRAG_STEPS = 10
const TWO_FINGER_STEP_PX = 12
/** The foot of the kitchen's stove (tiles, inside the house), and how far over it a tap lands on its body (CSS px). */
const STOVE_FOOT = { u: 7.934, v: 0.459 }
const STOVE_TAP_PX = 30
const FIRST_STEP = COOKING_STEPS.stove[0]!

const bubbleActions = (page: Page) => page.evaluate(() => window.__ff2!.bubbleOptions().map((option) => option.action))

/** Presses the plank of the open sheet. */
async function pressPlank(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__ff2!.bagActionOnPage() !== null)
  const plank = await stillOnPage(page, () => page.evaluate(() => window.__ff2!.bagActionOnPage()!))
  await page.mouse.click(plank.x, plank.y)
}

const spentOnDishes = (page: Page, lenha: number, milho: number) =>
  page.waitForFunction(
    ([lenha, milho]) => {
      const units = (id: string) => window.__ff2!.player().inventory.find(({ itemId }) => itemId === id)?.qty ?? 0
      return units('lenha') === lenha && units('milho') === milho && window.__ff2!.pendingCommands() === 0
    },
    [lenha, milho] as const,
  )

async function openStove(page: Page): Promise<void> {
  const stove = await tileOnPage(page, STOVE_FOOT.u, STOVE_FOOT.v)
  await page.mouse.click(stove.x, stove.y - STOVE_TAP_PX)
  const cook = await stillOnPage(page, () => bubbleOf(page, 'cook'))
  await page.mouse.click(cook.x, cook.y)
}

/**
 * Two ears of corn and a log from the Bolsa go on the kitchen's stove as a pamonha (#803). With its only place taken the
 * sheet opens on the queue, whose next places are bought there, and a second pamonha waits in one of them.
 */
async function cookTwoPamonhas(page: Page): Promise<void> {
  await openStove(page)
  await pressPlank(page)
  await spentOnDishes(page, 2, 2)
  await openStove(page)
  await page.waitForFunction(() => window.__ff2!.bagCellOnPage(1) !== null)
  const more = await stillOnPage(page, () => page.evaluate(() => window.__ff2!.bagCellOnPage(1)!))
  await page.mouse.click(more.x, more.y)
  await pressPlank(page)
  await page.waitForFunction(() => window.__ff2!.player().reis === 0 && window.__ff2!.pendingCommands() === 0)
  const recipes = await stillOnPage(page, () => page.evaluate(() => window.__ff2!.bagTabOnPage(0)!))
  await page.mouse.click(recipes.x, recipes.y)
  await page.waitForFunction(() => window.__ff2world!.bagActionLabel() === 'Pôr na fila')
  await pressPlank(page)
  await spentOnDishes(page, 1, 0)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.__ff2!.bagGone())
}

/** Indoors the view is dragged both ways like on any map (Lucas, 2026-12-29), and stays where it was left. */
async function dragTheRoom(page: Page): Promise<void> {
  await cameraSettled(page)
  const before = await tileOnPage(page, 3, 3)
  const box = (await page.locator('canvas').boundingBox())!
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + ROOM_DRAG_PX, from.y + ROOM_DRAG_PX, { steps: 10 })
  await page.mouse.up()
  await cameraSettled(page)
  const after = await tileOnPage(page, 3, 3)
  expect(after.x).toBeGreaterThan(before.x + ROOM_DRAG_PX / 2)
  expect(after.y).toBeGreaterThan(before.y + ROOM_DRAG_PX / 2)
}

test('the same farm opens the renovated house, where one sleeps and cooks, and returns through its sill', async ({
  page,
}) => {
  const errors = await openGame(
    page,
    `${startingAt(12, 16)}&nivel=${FIRST_STEP.level}&reis=${FIRST_STEP.price}&consertos=casa:1&bolsa=lenha:3,milho:4`,
  )
  // The porch jar stands before the door: a tap on its flowers is its own (#206).
  await cameraSettled(page)
  const jar = (await api(page, () => window.__ff2!.porchJar()))!.onPage
  const [note] = await Promise.all([
    page.waitForFunction(() => window.__ff2!.porchJar()!.note),
    page.mouse.click(jar.x, jar.y),
  ])
  expect([JAR_TEXT.empty.day.name, JAR_TEXT.empty.night.name]).toContain(await note.jsonValue())
  for (const [u, v, area, x, y] of [
    [9.9, 11.2, 'casa-quarto', 2.5, 5.5],
    [2.5, 6.5, 'farm', 11.5, 15],
  ] as const) {
    const door = await tileOnPage(page, u, v)
    await page.mouse.click(door.x, door.y)
    const enter = await stillOnPage(page, () => bubbleOf(page, 'enter'))
    await page.mouse.click(enter.x, enter.y)
    await page.waitForFunction((area) => window.__ff2?.area === area, area)
    expect(await position(page)).toEqual({ u: x, v: y })
    if (area === 'casa-quarto') {
      await dragTheRoom(page)
      const mat = await tileOnPage(page, 1, 2)
      await page.mouse.click(mat.x, mat.y)
      const sleep = await stillOnPage(page, () => bubbleOf(page, 'sleep'))
      await page.mouse.click(sleep.x, sleep.y)
      await page.waitForFunction(
        () =>
          window.__ff2!.player().energyRate === 1.1 &&
          !window.__ff2!.player().changingPose &&
          window.__ff2!.pendingCommands() === 0,
      )
      const floor = await tileOnPage(page, 3, 3)
      await page.mouse.click(floor.x, floor.y)
      expect(await bubbleActions(page)).toEqual(['wake'])
      const wake = await stillOnPage(page, () => bubbleOf(page, 'wake'))
      await page.mouse.click(wake.x, wake.y)
      await page.waitForFunction(
        () =>
          window.__ff2!.player().energyRate === 0.5 &&
          !window.__ff2!.player().changingPose &&
          window.__ff2!.pendingCommands() === 0,
      )
      await cookTwoPamonhas(page)
    }
  }
  expect(errors).toEqual([])
})

test('the keyboard walks and turns the farmer, and the action key opens the bubbles of the zone', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'keyboard is desktop only')
  // In front of the garden fence (#139), where the action key finds a zone after a walk in through the gate.
  await openGame(page, startingAt(20, 24.4))
  const start = await position(page)
  await page.keyboard.down('d')
  await page.waitForFunction(({ u, v }) => {
    const current = window.__ff2!.position()
    return current.u !== u || current.v !== v
  }, start)
  await page.keyboard.up('d')
  const end = await position(page)
  // Screen-right on iso ground is +u and -v.
  expect(end.u).toBeGreaterThan(start.u)
  expect(end.v).toBeLessThan(start.v)
  expect(await page.evaluate(() => window.__ff2!.facing())).toBe('right')

  await walkTo(page, 20, 20)
  await page.keyboard.press('e')
  expect(await bubbleActions(page)).toContain('walk')
  expect((await bubbleActions(page)).length).toBeGreaterThan(1)
})

test(
  'a tap on empty ground opens a single "walk" bubble, and choosing it walks there',
  { tag: PHONE_TAG },
  async ({ page }) => {
    await openGame(page)
    const start = await position(page)
    const spot = await page.evaluate(() => window.__ff2!.tileToPage(15.5, 21.5))
    await page.mouse.click(spot.x, spot.y)
    expect(await page.evaluate(() => window.__ff2!.isWalking())).toBe(false)
    const bubbles = await page.evaluate(() => window.__ff2!.bubblesOnPage())
    expect(bubbles).toHaveLength(1)
    await page.mouse.click(bubbles[0]!.x, bubbles[0]!.y)
    expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'ground', action: 'walk' })
    await page.waitForFunction(() => !window.__ff2!.isWalking())
    const end = await position(page)
    expect(Math.hypot(end.u - start.u, end.v - start.v)).toBeGreaterThan(1)
    expect(end.u).toBeCloseTo(15.5, 0)
  },
)

test('a tap on a thing opens "walk" and the actions that fit it: grass, tilled plot, well', async ({ page }) => {
  await openGame(page)
  const grass = await page.evaluate(() => window.__ff2!.tileToPage(18.5, 21.5))
  await page.mouse.click(grass.x, grass.y)
  // (18, 21) is outside the starting 4x4 garden (u 18..21, v 17..20), so only 'walk' is offered.
  expect(await bubbleActions(page)).toEqual(['walk'])
  // A tap beside open bubbles only closes them; the next tap opens new ones.
  const beside = await page.evaluate(() => window.__ff2!.tileToPage(20.5, 21.5))
  await page.mouse.click(beside.x, beside.y)
  expect(await bubbleActions(page)).toEqual([])
  const tilled = await page.evaluate(() => window.__ff2!.tileToPage(19.5, 18.5))
  await page.mouse.click(tilled.x, tilled.y)
  expect(await bubbleActions(page)).toEqual(['walk', 'plant', 'water'])
  const plant = await bubbleOf(page, 'plant')
  await page.mouse.click(plant.x, plant.y)
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'zone:plot', action: 'plant' })

  await walkTo(page, 19, 12.5)
  await cameraSettled(page)
  // A point on the well's sprite, a little above its foot.
  const well = await page.evaluate(() => window.__ff2!.tileToPage(18.6, 9.1))
  // The seed arc is still open: the first tap on the well only closes it.
  await page.mouse.click(well.x, well.y)
  expect(await bubbleActions(page)).toEqual([])
  await page.mouse.click(well.x, well.y)
  expect(await bubbleActions(page)).toEqual(['walk', 'draw-water', 'move'])
  const draw = await bubbleOf(page, 'draw-water')
  await page.mouse.click(draw.x, draw.y)
  expect(await page.evaluate(() => window.__ff2!.lastAction())).toEqual({ target: 'piece:poco', action: 'draw-water' })
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])
})

test('parallel fingers pan and a pinch changes only the world zoom', { tag: PHONE_TAG }, async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only')
  await openGame(page)
  await cameraSettled(page)
  const before = await page.evaluate(() => window.__ff2!.cameraScroll())
  const box = (await page.locator('canvas').boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const span = async () => page.evaluate(() => window.__ff2!.tileToPage(2, 1).x - window.__ff2!.tileToPage(1, 1).x)
  const initial = await span()
  const bag = await page.evaluate(() => window.__ff2!.bagButtonOnPage())
  const fingers = (dy: number, gap = 0.1) => [
    { x: box.x + box.width * (0.5 - gap), y: box.y + box.height * 0.5 + dy, id: 1 },
    { x: box.x + box.width * (0.5 + gap), y: box.y + box.height * 0.5 + dy, id: 2 },
  ]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(0) })
  for (let step = 1; step <= TWO_FINGER_DRAG_STEPS; step++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(step * TWO_FINGER_STEP_PX) })
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const after = await page.evaluate(() => window.__ff2!.cameraScroll())
  // Fingers moved down, so the camera scrolls up (shows what is above).
  expect(after.y).toBeLessThan(before.y - 10)
  expect(await span()).toBeCloseTo(initial)
  const pinch = async (start: number, end: number) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(0, start) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(0, end) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await pinch(0.3, 0.1)
  await expect.poll(span).toBeCloseTo(initial * 0.67)
  expect(await page.evaluate(() => window.__ff2!.bagButtonOnPage())).toEqual(bag)
  await pinch(0.1, 0.3)
  await expect.poll(span).toBeCloseTo(initial)
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])
})

test("a one-finger drag pans the camera; the farmer's pin and a walk order each bring it back to the player", async ({
  page,
}) => {
  await openGame(page)
  await cameraSettled(page)
  const before = await page.evaluate(() => window.__ff2!.cameraScroll())
  const box = (await page.locator('canvas').boundingBox())!
  const drag = async (fromX: number, toX: number, dy: number) => {
    await page.mouse.move(fromX, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(toX, box.y + box.height / 2 + dy, { steps: 10 })
    await page.mouse.up()
  }
  // The farmer at the middle, dragged across the whole canvas: they leave the screen.
  await drag(box.x + PIN_DRAG_INSET_PX, box.x + box.width - PIN_DRAG_INSET_PX, 0)
  const after = await page.evaluate(() => window.__ff2!.cameraScroll())
  expect(after.x).toBeLessThan(before.x - 10)
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])

  // The camera glides a little each frame, so how long it takes depends on the frame rate: wait for it to arrive.
  const offCentre = async (u: number, v: number) => {
    const onPage = await page.evaluate(([tu, tv]) => window.__ff2!.tileToPage(tu!, tv!), [u, v])
    return Math.max(
      Math.abs(onPage.x - (box.x + box.width / 2)) / box.width,
      Math.abs(onPage.y - (box.y + box.height / 2)) / box.height,
    )
  }
  // A pin on the screen's edge shows where the farmer went; a tap on it glides the view back and it goes away.
  const readPin = () => page.evaluate(() => window.__ff2!.farmerPinOnPage())
  await expect.poll(readPin).not.toBeNull()
  // Its hit circle is centred on it, so a tap on its middle lands while it is still springing in.
  const pin = await readPin()
  expect(pin!.x).toBeGreaterThan(box.x + box.width / 2)
  // The disc shows the farmer's head, not blank paper: the middle of the pin holds many colours (hat, face, shirt).
  await expect
    .poll(async () => {
      const at = (await readPin())!
      const shot = PNG.sync.read(
        await page.screenshot({
          clip: {
            x: at.x - PIN_PORTRAIT_CLIP_PX,
            y: at.y - PIN_PORTRAIT_CLIP_PX,
            width: PIN_PORTRAIT_CLIP_PX * 2,
            height: PIN_PORTRAIT_CLIP_PX * 2,
          },
        }),
      )
      const colours = new Set<number>()
      for (let i = 0; i < shot.data.length; i += 4)
        colours.add((shot.data[i]! << 16) | (shot.data[i + 1]! << 8) | shot.data[i + 2]!)
      return colours.size
    })
    .toBeGreaterThan(PIN_PORTRAIT_MIN_COLOURS)
  // A drag towards the pin leaves it where it is; let go on it, the map only pans: the farmer stays off the screen (Lucas, 2026-12-25).
  const scrolled = await page.evaluate(() => window.__ff2!.cameraScroll())
  await page.mouse.move(pin!.x - PIN_DROP_DRAG_PX, pin!.y)
  await page.mouse.down()
  await page.mouse.move(pin!.x, pin!.y, { steps: 10 })
  await page.mouse.up()
  await cameraSettled(page)
  const dropped = await page.evaluate(() => window.__ff2!.cameraScroll())
  expect(dropped.x).toBeLessThan(scrolled.x - 10)
  const pinNow = (await readPin())!
  await page.mouse.click(pinNow.x, pinNow.y)
  const here = await position(page)
  await expect.poll(() => offCentre(here.u, here.v)).toBeLessThan(CENTRED_SHARE)
  await expect.poll(readPin).toBeNull()
  expect(await page.evaluate(() => window.__ff2!.bubblesOnPage())).toEqual([])

  await drag(box.x + box.width / 2, box.x + box.width / 2 + 80, 80)
  const end = await walkTo(page, 15, 21)
  await expect.poll(() => offCentre(end.u, end.v)).toBeLessThan(CENTRED_SHARE)
})

test(
  'Mover leaves the well lifted until the check, persists on reload, honours X and takes the dog with his house',
  { tag: PHONE_TAG },
  async ({ page, isMobile }) => {
    const start = `${startingAt(18.5, 11.5)}&consertos=casinha:1`
    await openGame(page, start)
    const preview = () => page.evaluate(() => window.__ff2!.movePreview())
    const tap = async (p: { x: number; y: number }) =>
      isMobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y)
    const cdp = await page.context().newCDPSession(page)
    const canvas = (await page.locator('canvas').boundingBox())!
    const offPiece = { x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height * 0.6 }
    const move = async (u: number, v: number) => {
      await cameraSettled(page)
      await tap(await tileOnPage(page, u, v))
      await tap(await stillOnPage(page, () => bubbleOf(page, 'move')))
      await expect.poll(preview).not.toBeNull()
    }
    const drag = async (du: number, dv: number) => {
      // Drag from clear ground, not the piece itself, by a whole number of tiles.
      const from = await tileOnPage(page, 0, 0)
      const to = await tileOnPage(page, du, dv)
      const finger = (share: number) => [
        { x: offPiece.x + (to.x - from.x) * share, y: offPiece.y + (to.y - from.y) * share, id: 1 },
      ]
      if (!isMobile) {
        const end = finger(1)[0]!
        await page.mouse.move(offPiece.x, offPiece.y)
        await page.mouse.down()
        await page.mouse.move(end.x, end.y, { steps: 5 })
        await page.mouse.up()
        return
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: finger(0) })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: finger(1) })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const finish = async (button: 'ok' | 'cancel') => {
      const point = await stillOnPage(page, async () => (await preview())![button])
      await tap(point)
      await expect.poll(preview).toBeNull()
    }
    /** Where a piece is that was at a place and went this much further (tiles). */
    const past = (place: { x: number; y: number }, du: number, dv: number) => ({
      x: expect.closeTo(place.x + du, 3),
      y: expect.closeTo(place.y + dv, 3),
    })
    // Tap above the foot on the well's sprite. Dropping it on the barrel is refused.
    await move(18.6, 9.1)
    await tap(offPiece)
    expect(await bubbleActions(page)).toEqual([])
    await drag(-4, 0)
    await expect.poll(preview).toMatchObject({ refusal: 'ocupado' })
    const barrel = (await preview())!.position
    await expect.poll(() => page.evaluate(() => window.__ff2!.noticeText())).toBe('Lugar ocupado')
    await tap(await stillOnPage(page, async () => (await preview())!.ok))
    expect((await preview())?.refusal).toBe('ocupado')
    await drag(6, 4)
    await expect.poll(preview).toMatchObject({ position: past(barrel, 6, 4), refusal: null })
    const well = (await preview())!.position
    await expect.poll(() => page.evaluate(() => window.__ff2!.noticeText())).not.toBe('Lugar ocupado')
    await finish('ok')
    await page.reload()
    await page.waitForFunction(() => window.__ff2?.ready === true)
    await move(20.6, 13.6)
    expect((await preview())?.position).toEqual(well)
    await drag(-2, -4)
    // Back over the map's own spot, it goes right into it.
    await expect.poll(preview).toMatchObject({ position: { x: 19, y: 9.5 }, refusal: null })
    await finish('cancel')
    await tap(await tileOnPage(page, 20.6, 13.6))
    expect(await bubbleActions(page)).toEqual(['walk', 'draw-water', 'move'])
    // The mended doghouse goes with its dog.
    await tap(offPiece)
    await walkTo(page, 10.5, 17.5)
    const dog = () => page.evaluate(() => window.__ff2!.guardDogTile())
    await page.waitForFunction(() => window.__ff2!.guardDogTile() !== null)
    const before = (await dog())!
    await move(8.4, 14.4)
    // In two drags: in one, the finger would end in the screen's edge band (MOVE.edgePx), where the camera pans on its
    // own for as long as the finger rests there, so a slow runner dropped the house tiles away.
    const house = (await preview())!.position
    // It ends on grass that is free on the farm of every biome (a rio farm has clay a step to the left).
    await drag(2, 3)
    const halfway = (await preview())!.position
    await drag(1, 4)
    await expect.poll(preview).toMatchObject({ position: past(halfway, 1, 4), refusal: null })
    const yard = (await preview())!.position
    await finish('ok')
    const after = (await dog())!
    expect(after.x - before.x).toBeCloseTo(yard.x - house.x)
    expect(after.y - before.y).toBeCloseTo(yard.y - house.y)
  },
)
