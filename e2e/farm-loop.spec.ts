import { expect, test } from '@playwright/test'
import { CHEST_STEPS, ENERGY_COST, recipeFor } from '@ff2/shared'
import { TOUR_LINES } from '../apps/client/src/constants/tour'
import { CONTINUE_MARK } from '../apps/client/src/constants/ui'
import {
  api,
  BY_THE_MAILBOX,
  MAILBOX_TAP,
  tapMailBubble,
  bubbleOf,
  cameraSettled,
  dialogOnPage,
  freezeGame,
  openGame,
  startingAt,
  plantByDrag,
  recordAnimations,
  recordedAnimations,
  settled,
  stillOnPage,
  tapTile,
  tileOnPage,
  unfreezeGame,
  waitForWorkDone,
  walkTo,
} from './game'

// Growth, harvest, the shipping box at midnight and energy refusals need the server's clock to move: they are
// checked on the server (apps/server farmRoom.test.ts, shared farming tests). No client can move that clock.
/** A ground point beside the field (maps/farm.tmj zone "field": cells u 17-24, v 16-23). */
const OFF_FIELD = { x: 15.5, y: 18.5 }
/** Where to tap a young tree, a rock, twigs and weeds within reach of one view: the same on the farm of every biome. */
const TREE = [27.6, 19.6] as const
const ROCK = [30.5, 24.4] as const
const TWIGS = [29.8, 17.9] as const
const WEEDS = [29.5, 22.4] as const
const AMONG_THEM = [29.5, 20.5] as const
/** A dish the farmer eats out of the Bolsa. */
const LOAF = 'broa-de-milho'
/** Free plots of the starting garden, one after another, for every lettuce of the starter Bolsa. */
const LETTUCE_ROWS: [number, number][] = [
  [18.5, 19.5],
  [19.5, 19.5],
  [20.5, 19.5],
  [20.5, 20.5],
  [19.5, 20.5],
  [18.5, 20.5],
]

test('plants from the seed arc with the energy cost over the finger, then waters with the can in hand, in a debug rain', async ({
  page,
}) => {
  // A debug sky (#304, `?tempo=chuva`) only draws rain: it never wets a plot, so the dry plot below stays dry.
  await openGame(page, `${startingAt(21.5, 21.5)}&tempo=chuva`)
  await expect.poll(() => api(page, () => window.__ff2world!.weather()?.drops ?? 0)).toBeGreaterThan(0)
  expect(await api(page, () => window.__ff2world!.weather())).toMatchObject({ kind: 'chuva', debug: true })
  const before = await api(page, () => window.__ff2!.player())
  const plots: [number, number][] = [
    [19.5, 18.5],
    [20.5, 18.5],
  ]
  await recordAnimations(page)
  const cost = await plantByDrag(page, 'semente-rabanete', plots, { frozen: true })
  // The tag shows what the marked plots will cost (the drag may cross more plots on its way).
  expect(cost).toBeGreaterThanOrEqual(plots.length * ENERGY_COST.plant)
  await waitForWorkDone(page)
  // Planted on dry soil: the crop waits for water and shows it (a drop over the plant).
  await expect
    .poll(() => api(page, () => window.__ff2!.tile(19, 18)))
    .toMatchObject({ crop: 'rabanete', ripe: false, thirsty: true })
  expect(await api(page, () => window.__ff2!.tile(20, 18))).toMatchObject({ crop: 'rabanete', ripe: false })
  const planted = await api(page, () => window.__ff2!.player())
  expect(planted.energy).toBeLessThan(before.energy)

  // A tap on "water" holds the can: with it in hand a tap in the field marks a cell and opens no bubbles; a tap off
  // the field, where the can can never work, puts it away (Lucas, 2026-12-11) and opens nothing either.
  await tapTile(page, 19.5, 18.5)
  const water = await bubbleOf(page, 'water')
  await page.mouse.click(water.x, water.y)
  expect(await api(page, () => window.__ff2!.toolInHand())).toBe('water')
  // With the can out, the plots that take water are outlined (#154): dry tilled plots, never the grass beside them.
  // The chip changes on input; the outlines follow on the next farm frame.
  const outlines = () => api(page, () => window.__ff2!.waterOutlined())
  await expect.poll(outlines).toEqual(expect.arrayContaining(['20,18', '21,18']))
  expect(await outlines()).not.toContain('17,18')
  await tapTile(page, 20.5, 18.5)
  expect(await api(page, () => window.__ff2!.bubblesOnPage())).toEqual([])
  await tapTile(page, OFF_FIELD.x, OFF_FIELD.y)
  expect(await api(page, () => window.__ff2!.toolInHand())).toBeNull()
  await expect.poll(outlines).toEqual([])
  expect(await api(page, () => window.__ff2!.bubblesOnPage())).toEqual([])
  await waitForWorkDone(page)
  expect(await api(page, () => window.__ff2!.player())).toMatchObject({ canCharges: 8 })
  await expect.poll(() => api(page, () => window.__ff2!.tile(19, 18))).toMatchObject({ wet: true, thirsty: false })
  expect(await api(page, () => window.__ff2!.tile(20, 18))).toMatchObject({ wet: true })
  // The rain is drawn only: the plot nobody watered stays dry under it (owner 2026-12-16, rain only rains for real).
  expect(await api(page, () => window.__ff2!.soil(21, 18).wet)).toBe(false)
  // Work reads as work (critique 01): the farmer played each work cycle, then went back to standing.
  const played = await recordedAnimations(page)
  expect(played.some((key) => key.startsWith('plantar-'))).toBe(true)
  expect(played.some((key) => key.startsWith('regar-'))).toBe(true)
  await expect.poll(() => api(page, () => window.__ff2!.animation())).toMatch(/^idle-/)

  // Two kinds of seed: Plantar opens the arc and shows no number. The lettuces planted, only radishes are left, and
  // Plantar is the radish itself with how many there are: one tap plants it (Lucas 2026-12-25).
  await plantByDrag(page, 'semente-alface', LETTUCE_ROWS)
  await waitForWorkDone(page)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  const { inventory } = await api(page, () => window.__ff2!.player())
  expect(inventory.some((stack) => stack.itemId === 'semente-alface')).toBe(false)
  const count = inventory.find((stack) => stack.itemId === 'semente-rabanete')!.qty
  await cameraSettled(page)
  await tapTile(page, 21.5, 18.5)
  const options = await api(page, () => window.__ff2!.bubbleOptions())
  expect(options.find((option) => option.action === 'plant')).toMatchObject({ seedId: 'semente-rabanete', count })
  const radish = await bubbleOf(page, 'plant')
  await page.mouse.click(radish.x, radish.y)
  await expect.poll(() => api(page, () => window.__ff2!.tile(21, 18))).toMatchObject({ crop: 'rabanete' })
})

test('by the gate: the shipping box opens its panel, the Bolsa has one tab, the seed crate sells a seed', async ({
  page,
}) => {
  await openGame(page, startingAt(10.5, 32.5))
  // A point on the box's sprite (out by the gate), a little above its foot.
  await tapTile(page, 9.7, 31.0)
  const ship = await bubbleOf(page, 'ship')
  await page.mouse.click(ship.x, ship.y)
  await page.waitForFunction(() => window.__ff2!.bagTab() === 0)

  // One tap switches from the box to the single Bolsa tab.
  const bagButton = await api(page, () => window.__ff2!.bagButtonOnPage())
  await page.mouse.click(bagButton.x, bagButton.y)
  await page.waitForFunction(() => window.__ff2!.bagTab() === 0)
  await settled(page, (i) => window.__ff2!.bagTabOnPage(i), 0)
  expect(await api(page, () => window.__ff2!.bagTabOnPage(1))).toBeNull()
  const carried = await api(page, () => window.__ff2!.bagStacks())
  expect(carried).toHaveLength((await api(page, () => window.__ff2!.player())).inventory.length)
  expect(carried.filter((e) => e.itemId === 'ferramenta-vara').map((e) => e.qty)).toEqual([1])
  expect(carried[0]?.itemId).toBe('semente-rabanete')
  await page.mouse.click(bagButton.x, bagButton.y)
  await page.waitForFunction(() => window.__ff2!.bagGone())

  // Tia Lurdinha's crate (#135): selecting the same seed twice must not buy it.
  const start = await api(page, () => window.__ff2!.player())
  const seedsBefore = start.inventory.find((s) => s.itemId === 'semente-rabanete')?.qty ?? 0
  await walkTo(page, 12.5, 32.5)
  await cameraSettled(page)
  await tapTile(page, 14.1, 33.2)
  await page.waitForFunction(() => window.__ff2!.bubbleOptions().some((o) => o.action === 'crate-buy'))
  const buy = await bubbleOf(page, 'crate-buy')
  await page.mouse.click(buy.x, buy.y)
  const radish = await settled(page, (i) => window.__ff2!.bagCellOnPage(i), 0)
  await page.mouse.click(radish.x, radish.y)
  // The receipt and selector agree before the explicit purchase.
  await expect
    .poll(() => api(page, () => window.__ff2!.bagFooter()))
    .toEqual({ name: 'Rabanete', receipt: '1 UN', amount: 2 })
  await page.mouse.click(radish.x, radish.y)
  expect(await api(page, () => window.__ff2!.player().reis)).toBe(start.reis)
  // The seed's "i" turns its card open as at her stall, and a new quantity lays the paper back over it.
  const info = await settled(page, () => window.__ff2world!.bagInfoOnPage(), 0)
  await page.mouse.click(info.x, info.y)
  const plus = await settled(page, () => window.__ff2!.bagQuantityOnPage('plus'), 0)
  await page.mouse.click(plus.x, plus.y)
  await expect.poll(() => api(page, () => window.__ff2!.bagFooter()?.amount)).toBe(4)
  const minus = await settled(page, () => window.__ff2!.bagQuantityOnPage('minus'), 0)
  await page.mouse.click(minus.x, minus.y)
  const confirm = await settled(page, () => window.__ff2!.bagActionOnPage(), 0)
  await page.mouse.click(confirm.x, confirm.y)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  const after = await api(page, () => window.__ff2!.player())
  expect(after.reis).toBe(start.reis - 2)
  expect(after.inventory.find((s) => s.itemId === 'semente-rabanete')?.qty ?? 0).toBe(seedsBefore + 1)
})

test('a letter in the mailbox: the flag and balloon show it, Ler opens it, reading it drops the flag (#289)', async ({
  page,
}) => {
  // Tio Cedinho's letter about the coop waits: the seat's first round put it in the mailbox by the house.
  await openGame(page, `${startingAt(BY_THE_MAILBOX[0], BY_THE_MAILBOX[1])}&carta=galinheiro`)
  await page.waitForFunction(() => window.__ff2!.mailbox().letterWaits)
  await tapTile(page, MAILBOX_TAP[0], MAILBOX_TAP[1])
  await page.waitForFunction(() => window.__ff2!.bubbleOptions().some((o) => o.action === 'read-letter'))
  expect(await api(page, () => window.__ff2!.bubbleOptions().map((o) => o.action))).not.toContain('letters')
  await tapMailBubble(page, 'read-letter')
  const middle = await tileOnPage(page, BY_THE_MAILBOX[0], BY_THE_MAILBOX[1])
  await page.waitForFunction(() => window.__ff2!.mailbox().sheetOpen, undefined, { polling: 'raf' })
  // Still unread while it is on show; a tap, even while it is still unfolding, folds it away, and then the balloon
  // pops and the flag drops.
  expect(await api(page, () => window.__ff2!.mailbox().letterWaits)).toBe(true)
  await page.mouse.click(middle.x, middle.y)
  await page.waitForFunction(() => !window.__ff2!.mailbox().letterWaits)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  // Closing the only letter leaves the list accessible, including the new receipt in Lidas.
  expect(await api(page, () => window.__ff2!.mailbox().sheetOpen)).toBe(true)
  await page.mouse.click(8, 8)
  await page.waitForFunction(() => !window.__ff2!.mailbox().sheetOpen)
  // With the sheet and dimmer off screen, the mailbox now offers the kept letters.
  await tapTile(page, MAILBOX_TAP[0], MAILBOX_TAP[1])
  await page.waitForFunction(() => window.__ff2!.bubbleOptions().some((o) => o.action === 'letters'))
})

test('the Baú beside the house grows with its next step, keeps a stack from the Bolsa and gives it back (#410, #409)', async ({
  page,
}) => {
  const step = CHEST_STEPS[0]!
  await openGame(page, `${startingAt(12.5, 16.5)}&nivel=${step.level}&reis=${step.price}`)
  // A point on the chest's sprite, right of the door step, a little above its foot.
  await tapTile(page, 13.2, 14.4)
  // The second bubble pays the step at once: the slots are the server's before the show ends.
  const grow = await bubbleOf(page, 'grow-chest')
  await page.mouse.click(grow.x, grow.y)
  await page.waitForFunction((slots) => window.__ff2!.player().chestSlots === slots, step.slots)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  expect(await api(page, () => window.__ff2!.player())).toMatchObject({ chestSlots: step.slots, reis: 0 })
  await tapTile(page, 13.2, 14.4)
  const open = await bubbleOf(page, 'chest')
  await page.mouse.click(open.x, open.y)
  await page.waitForFunction(() => window.__ff2!.bagTab() === 0 && window.__ff2!.bagStacks().length > 0)
  const stacks = await api(page, () => window.__ff2!.bagStacks())
  const first = stacks[0]!
  expect(first.itemId).toBe('semente-rabanete')
  expect(stacks.filter((e) => e.itemId === 'ferramenta-vara')).toHaveLength(1)
  const cell = await settled(page, (i) => window.__ff2!.bagCellOnPage(i), 0)
  await page.mouse.click(cell.x, cell.y)
  expect(await api(page, () => window.__ff2!.player().chest)).toEqual([])
  expect(await api(page, () => window.__ff2!.bagQuantity())).toBe(first.qty)
  const store = await settled(page, () => window.__ff2!.bagActionOnPage(), 0)
  await page.mouse.click(store.x, store.y)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  const kept = await api(page, () => window.__ff2!.player().chest)
  expect(kept).toEqual([{ itemId: first.itemId, quality: first.quality, qty: first.qty }])
  // The Baú's tab lists it. Retirar gives it back to the Bolsa.
  const tab = await settled(page, (i) => window.__ff2!.bagTabOnPage(i), 1)
  await page.mouse.click(tab.x, tab.y)
  await page.waitForFunction(() => window.__ff2!.bagTab() === 1)
  const back = await settled(page, (i) => window.__ff2!.bagCellOnPage(i), 0)
  await page.mouse.click(back.x, back.y)
  const take = await settled(page, () => window.__ff2!.bagActionOnPage(), 0)
  await page.mouse.click(take.x, take.y)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  expect(await api(page, () => window.__ff2!.player().chest)).toEqual([])
})

test("a tap closes Tio Cedinho's line and Pular ends his tour for good (#137, #657)", async ({ page }) => {
  const errors = await openGame(page, 'debug&tour')
  await page.waitForFunction(() => window.__ff2!.tour().step === 'plantar' && window.__ff2!.tour().hand)
  // Once typed the line waits with its arrow; a tap closes it, and the hand and Pular stay for the step.
  await page.waitForFunction(
    ([text, arrow]) => {
      const texts = window.__ff2entry!.texts()
      return texts.includes(text) && texts.includes(arrow)
    },
    [TOUR_LINES.plantar!, CONTINUE_MARK] as const,
  )
  const line = await stillOnPage(page, () => dialogOnPage(page))
  await page.mouse.click(line.x, line.y)
  await page.waitForFunction(() => window.__ff2entry!.layout().dialogs.length === 0)
  expect(await api(page, () => window.__ff2!.tour())).toMatchObject({ step: 'plantar', hand: true })
  // The tap that closed the line must not reach the ground underneath.
  expect(await api(page, () => window.__ff2!.bubbleOptions())).toEqual([])
  // Pular rides above the HUD's bottom row, which may still be sliding in on a slow runner.
  const skip = await stillOnPage(page, async () => (await api(page, () => window.__ff2!.tour().skipOnPage))!)
  await page.mouse.click(skip.x, skip.y)
  await page.waitForFunction(() => window.__ff2!.tour().step === null && !window.__ff2!.tour().hand)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  // The tap that removed the button must not reach the ground underneath.
  expect(await api(page, () => window.__ff2!.bubbleOptions())).toEqual([])
  // The server keeps it: the game opened again shows no tour.
  errors.push(...(await openGame(page, 'debug&tour')))
  expect(await api(page, () => window.__ff2!.player().tourStep)).toBe('fim')
  expect(await api(page, () => window.__ff2!.tour().step)).toBeNull()
  expect(errors).toEqual([])
})

test('a bronze can set to the line on the chip waters 3 plots in one swing for 2 energy, which a loaf eaten there gives back (#401)', async ({
  page,
}) => {
  const errors = await openGame(
    page,
    `${startingAt(19.5, 21.5)}&ferramentas=regador:1&nivel=${recipeFor(LOAF)!.level}&bolsa=${LOAF}:1`,
  )
  // Taking the can out on a plot: the chip shows the area slot, on one plot; a tap on it picks the line.
  await cameraSettled(page)
  await tapTile(page, 21.5, 18.5)
  const water = await bubbleOf(page, 'water')
  await page.mouse.click(water.x, water.y)
  await waitForWorkDone(page)
  const slot = await stillOnPage(page, async () => (await api(page, () => window.__ff2!.areaSlotOnPage()))!)
  expect(await api(page, () => window.__ff2!.areaSlotOnPage()?.shape)).toBe('one')
  await page.mouse.click(slot.x, slot.y)
  await expect.poll(() => api(page, () => window.__ff2!.areaSlotOnPage()?.shape)).toBe('line')

  // The garden's front row (the map tills the 4x4 garden): the line lies along it, centred on the plot tapped.
  const before = await api(page, () => window.__ff2!.player())
  await tapTile(page, 19.5, 20.5)
  await waitForWorkDone(page)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  for (const u of [18, 19, 20]) expect(await page.evaluate((cu) => window.__ff2!.soil(cu, 20).wet, u)).toBe(true)
  expect(await page.evaluate(() => window.__ff2!.soil(21, 20).wet)).toBe(false)
  const after = await api(page, () => window.__ff2!.player())
  expect(before.energy - after.energy).toBeCloseTo(2, 0)
  expect(before.canCharges - after.canCharges).toBe(3)

  // "Comer" closes the Bolsa at once, so the farmer is seen eating (Lucas 2026-12-29); then they stand as before.
  await recordAnimations(page)
  const bag = await stillOnPage(page, () => api(page, () => window.__ff2!.bagButtonOnPage()))
  await page.mouse.click(bag.x, bag.y)
  await page.waitForFunction(() => window.__ff2!.bagCellOnPage(0))
  const index = await page.evaluate((id) => window.__ff2!.bagStacks().findIndex((s) => s.itemId === id), LOAF)
  const loaf = await stillOnPage(page, () => page.evaluate((i) => window.__ff2!.bagCellOnPage(i)!, index))
  await page.mouse.click(loaf.x, loaf.y)
  const eat = await stillOnPage(page, () => page.evaluate(() => window.__ff2!.bagActionOnPage()!))
  await page.mouse.click(eat.x, eat.y)
  await expect.poll(() => recordedAnimations(page)).toContainEqual(expect.stringMatching(/^comer-/))
  expect(await api(page, () => window.__ff2!.bagTab())).toBe(-1)
  await expect.poll(() => api(page, () => window.__ff2!.animation())).toMatch(/^idle-/)
  await page.waitForFunction(() => window.__ff2!.pendingCommands() === 0)
  const fed = await api(page, () => window.__ff2!.player())
  expect(fed.energy).toBeGreaterThan(after.energy)
  expect(fed.inventory.some(({ itemId }) => itemId === LOAF)).toBe(false)
  expect(errors).toEqual([])
})

test('told while he fells a tree, a rock and twigs wait by number and are done in order; the X on a number takes weeds out', async ({
  page,
}) => {
  const errors = await openGame(page, startingAt(...AMONG_THEM))
  const chores = () => api(page, () => window.__ff2world!.chores())
  const numbers = () => api(page, () => window.__ff2world!.choreNumbersOnPage())
  const bubbles = () => api(page, () => window.__ff2!.bubbleOptions().map(({ action }) => action))
  const choose = async (action: string) => {
    const bubble = await bubbleOf(page, action)
    await page.mouse.click(bubble.x, bubble.y)
  }
  // He waits while he is told, however slow the machine: the queue is whole when he sets off.
  await freezeGame(page)
  const orders = [
    { at: TREE, action: 'chop' },
    { at: ROCK, action: 'mine' },
    { at: TWIGS, action: 'gather' },
    { at: WEEDS, action: 'cut' },
  ]
  // Busy or not, everything asks with its bubbles first (Lucas 2026-12-25).
  for (const { at, action } of orders) {
    const [u, v] = at
    await tapTile(page, u, v)
    expect(await bubbles()).toEqual(['walk', action])
    await choose(action)
  }
  const told = await chores()
  expect(told).toHaveLength(orders.length)
  expect((await numbers()).map(({ number }) => number)).toEqual([1, 2, 3, 4])

  // The numbers spring up as he sets off; he waits again while the last one is tapped.
  await unfreezeGame(page)
  const last = await stillOnPage(page, async () => (await numbers()).at(-1)!)
  await freezeGame(page)
  await page.mouse.click(last.x, last.y)
  expect(await bubbles()).toEqual(['walk', 'drop-chore'])
  await choose('drop-chore')
  const [twigs, weeds] = told.slice(-2)
  expect(await chores()).toContain(twigs)
  expect(await chores()).not.toContain(weeds)

  await unfreezeGame(page)
  await page.waitForFunction(() => window.__ff2world!.chores().length === 0 && window.__ff2!.pendingCommands() === 0)
  const bag = (await api(page, () => window.__ff2!.player())).inventory.map(({ itemId }) => itemId)
  expect(bag).toEqual(expect.arrayContaining(['lenha', 'pedra']))
  expect(bag).not.toContain('capim')
  expect(errors).toEqual([])
})
