import { describe, expect, it } from 'vitest'
import {
  addItem,
  checkPlace,
  cloneDoc,
  COOKING_SPOTS,
  COOKING_STEPS,
  cookingPlacesOf,
  countOf,
  createPlayerDoc,
  defaultStarterLook,
  FARM_REFUSAL,
  INVENTORY,
  isVisitorCommand,
  MINUTE_MS,
  parsePlayerCommand,
  queueAt,
  runFarmCommand,
  type CookingSpot,
  type FarmCommand,
  type GameMap,
  type PlayerDoc,
} from '../index'

const now = Date.UTC(2026, 11, 30, 12)
const DISH_MINUTES = { oven: 10, stove: 10 } as const
const COOK = {
  oven: { type: 'assar', product: 'broa-de-milho' },
  stove: { type: 'cozinhar', product: 'pamonha' },
} as const satisfies Record<CookingSpot, FarmCommand>
const TAKE = { oven: 'retirarFornada', stove: 'tirarDoFogao' } as const
const GROW = { oven: 'aumentarFilaDoForno', stove: 'aumentarFilaDoFogao' } as const

function cook(level = 40): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now,
  })
  doc.progress.level = level
  Object.assign(doc.repairs, { casa: 1, forno: 1 })
  doc.wallet.reis = 1_000_000
  doc.inventory = []
  for (const [itemId, qty] of [
    ['lenha', 20],
    ['fuba', 20],
    ['milho', 40],
  ] as const)
    addItem(doc.inventory, itemId, qty)
  return doc
}
const run = (doc: PlayerDoc, command: FarmCommand, at = now) =>
  runFarmCommand({ doc, now: at } as Parameters<typeof runFarmCommand>[0], command).refusal
const minute = (minutes: number) => now + minutes * MINUTE_MS

describe.each(COOKING_SPOTS)('the queue of the %s', (spot) => {
  const each = DISH_MINUTES[spot]

  it('grows step by step, in réis, each from its Nível on', () => {
    const doc = cook()
    expect(cookingPlacesOf(doc, spot)).toBe(1)
    for (const { level, places, price } of COOKING_STEPS[spot]) {
      doc.progress.level = level - 1
      doc.wallet.reis = price
      expect(run(doc, { type: GROW[spot] })).toBe(FARM_REFUSAL.locked)
      doc.progress.level = level
      doc.wallet.reis = price - 1
      expect(run(doc, { type: GROW[spot] })).toBe(FARM_REFUSAL.notEnoughMoney)
      doc.wallet.reis = price
      expect(run(doc, { type: GROW[spot] })).toBeNull()
      expect(doc.wallet.reis).toBe(0)
      expect(cookingPlacesOf(doc, spot)).toBe(places)
    }
    expect(run(doc, { type: GROW[spot] })).toBe(FARM_REFUSAL.locked)
    doc.repairs = {}
    doc.cooking[spot].level = 0
    doc.wallet.reis = 1_000_000
    expect(run(doc, { type: GROW[spot] })).toBe(FARM_REFUSAL.locked)
  })

  it('cooks one after the other by itself, each paid as it goes in', () => {
    const doc = cook()
    doc.cooking[spot].level = 1
    for (let i = 0; i < 3; i++) {
      expect(run(doc, COOK[spot])).toBeNull()
      expect(countOf(doc.inventory, 'lenha')).toBe(19 - i)
    }
    const full = cloneDoc(doc)
    expect(run(doc, COOK[spot])).toBe(FARM_REFUSAL.workBusy)
    expect(doc).toEqual(full)
    const { dishes } = doc.cooking[spot]
    expect(dishes.map(({ readyAt }) => readyAt)).toEqual([minute(each), minute(2 * each), minute(3 * each)])
    const { ready, cooking, waiting } = queueAt<(typeof dishes)[number]>(dishes, minute(each))
    expect([ready, cooking, waiting]).toEqual([[dishes[0]], dishes[1], [dishes[2]]])

    // A finished dish keeps its place; once the fire is out, the next one starts as it goes in.
    expect(run(doc, COOK[spot], minute(3 * each))).toBe(FARM_REFUSAL.workBusy)
    expect(run(doc, { type: TAKE[spot], startedAt: dishes[0]!.startedAt }, minute(4 * each))).toBeNull()
    expect(run(doc, COOK[spot], minute(4 * each))).toBeNull()
    expect(doc.cooking[spot].dishes.at(-1)).toMatchObject({ startedAt: minute(4 * each), readyAt: minute(5 * each) })
  })

  it('takes the picked dish, or all that are done and fit in the Bolsa, with the XP of each', () => {
    const doc = cook()
    doc.cooking[spot].level = 1
    for (let i = 0; i < 3; i++) run(doc, COOK[spot])
    const { dishes } = doc.cooking[spot]
    const { product } = COOK[spot]
    // Different stars take a slot each.
    dishes.forEach((dish, i) => (dish.quality = i))
    const take = { type: TAKE[spot] }
    expect(run(doc, { ...take, startedAt: dishes[1]!.startedAt }, minute(each))).toBe(FARM_REFUSAL.tooSoon)
    expect(run(doc, { ...take, startedAt: 1 }, minute(each))).toBe(FARM_REFUSAL.locked)

    const picked = cloneDoc(doc)
    expect(run(picked, { ...take, startedAt: dishes[1]!.startedAt }, minute(2 * each))).toBeNull()
    expect(picked.cooking[spot].dishes.map(({ quality }) => quality)).toEqual([0, 2])
    const one = picked.progress.xp

    while (doc.inventory.length < INVENTORY.bagSlots - 1) addItem(doc.inventory, 'pedra', INVENTORY.stackMax)
    expect(run(doc, take, minute(3 * each))).toBeNull()
    expect(doc.cooking[spot].dishes.map(({ quality }) => quality)).toEqual([1, 2])
    expect(doc.progress.xp).toBe(one)
    expect(run(doc, take, minute(3 * each))).toBe(FARM_REFUSAL.bagFull)
    doc.inventory = []
    expect(run(doc, take, minute(3 * each))).toBeNull()
    expect(doc.inventory.map(({ itemId }) => itemId)).toEqual([product, product])
    expect(doc.progress.xp).toBe(3 * one)
    expect(doc.cooking[spot].dishes).toEqual([])
  })

  it('is grown by its owner only, standing by it', () => {
    const command = { type: GROW[spot] }
    const map = {
      pieces: [{ piece: spot === 'oven' ? 'forno_quebrada' : 'fogao', position: { x: 5, y: 5 } }],
    } as unknown as GameMap
    expect(parsePlayerCommand({ ...command, price: 1 })).toEqual(command)
    expect(parsePlayerCommand({ type: TAKE[spot], startedAt: 'x' })).toBeNull()
    expect(isVisitorCommand(command)).toBe(false)
    expect(checkPlace(map, { x: 5, y: 6.5 }, command)).toBeNull()
    expect(checkPlace(map, { x: 15, y: 15 }, command)).toBe('too-far')
  })
})
