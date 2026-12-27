import { describe, expect, it } from 'vitest'
import {
  addItem,
  checkPlace,
  cloneDoc,
  COMMON_FISH,
  cookingEnergyOf,
  countOf,
  createPlayerDoc,
  defaultStarterLook,
  dishOf,
  energyAt,
  FARM_REFUSAL,
  HOUR_MS,
  INVENTORY,
  isVisitorCommand,
  itemInfo,
  itemsServingAs,
  MEAL_WAIT_HOURS,
  MINUTE_MS,
  parsePlayerCommand,
  priceAtQuality,
  QUALITY_TIERS,
  runFarmCommand,
  shipItem,
  shippingValue,
  STOVE,
  stoveRecipeFor,
  type GameMap,
  type StoveProduct,
} from '../index'
import { eatDish } from './meals'
import { cook, panLoadOf, takeFromStove } from './stove'

const now = Date.UTC(2026, 11, 27, 12)

function farmer(level: number) {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now,
  })
  doc.progress.level = level
  doc.repairs.casa = 1
  doc.inventory = []
  return doc
}

function stocked(product: StoveProduct, quality = 0) {
  const recipe = stoveRecipeFor(product)!
  const doc = farmer(recipe.level)
  for (const { itemId, units } of recipe.ingredients) addItem(doc.inventory, itemsServingAs(itemId)[0]!, units, quality)
  return doc
}

describe('the stove', () => {
  it.each([
    ['sashimi', 15, 2, 10, 1, 180, 31],
    ['pamonha', 15, 10, 15, 2, 1200, 61],
    ['peixe-frito', 19, 8, 18, 3, 2100, 127],
    ['moqueca', 21, 25, 22, 5, 4400, 267],
    ['ovo-cozido', 22, 5, 15, 1, 1050, 53],
    ['cuscuz-com-ovo', 23, 12, 18, 2, 3200, 133],
    ['omelete-caipira', 24, 20, 20, 4, 5000, 240],
    ['bolo-de-fuba', 30, 30, 25, 5, 9800, 320],
  ] as const)(
    'cooks %s for the farmer energy alone and gives its XP as it is taken out',
    (product, level, minutes, energy, cost, price, xp) => {
      const doc = stocked(product, 1)
      const before = energyAt(doc.energy, now)
      doc.progress.level = level - 1
      expect(cook(doc, product, now)).toBe(FARM_REFUSAL.locked)
      doc.progress.level = level
      expect(cook(doc, product, now)).toBeNull()
      expect(doc.inventory).toEqual([])
      expect(energyAt(doc.energy, now)).toBe(before - cost)

      const ready = now + minutes * MINUTE_MS
      const later = cloneDoc(doc)
      expect(later.stove).toEqual({ product, quality: 1, startedAt: now, readyAt: ready })
      expect(cook(later, product, ready)).toBe(FARM_REFUSAL.workBusy)
      expect(takeFromStove(later, ready - 1)).toBe(FARM_REFUSAL.tooSoon)
      expect(later.progress).toMatchObject({ level, xp: 0 })
      expect(takeFromStove(later, ready)).toBeNull()
      expect(takeFromStove(later, ready)).toBe(FARM_REFUSAL.locked)
      expect(later.progress).toMatchObject({ level, xp })

      const sale = cloneDoc(later)
      expect(shipItem(sale, product, 1, 1, ready)).toBeNull()
      expect(shippingValue(sale)).toBe(priceAtQuality(price, 1))
      later.energy.current = 0
      later.energy.updatedAt = ready
      expect(eatDish(later, product, 1, ready)).toBeNull()
      expect(later.energy.current).toBe(energy)
      expect(later.lastMeal).toBe(product)
    },
  )

  it('sells for more than what goes in the pan, however good the ingredients are', () => {
    for (const { name, price, ingredients } of STOVE.recipes) {
      for (let quality = 0; quality < QUALITY_TIERS; quality++) {
        const worth = ingredients.map(({ itemId, units }) => {
          const prices = itemsServingAs(itemId).map((id) => priceAtQuality(itemInfo(id)!.sellPrice, quality))
          return units * Math.max(...prices)
        })
        const raw = worth.reduce((sum, reis) => sum + reis, 0)
        expect(priceAtQuality(price, quality), `${name} ${quality}`).toBeGreaterThan(raw)
      }
    }
  })

  it('takes only common fish, the cheapest first, and never a rare one', () => {
    const doc = farmer(21)
    addItem(doc.inventory, 'peixe-dourado', 3)
    addItem(doc.inventory, 'peixe-traira', 3)
    addItem(doc.inventory, 'peixe-bagre', 2)
    expect(itemsServingAs(COMMON_FISH)).not.toContain('peixe-dourado')
    addItem(doc.inventory, 'fuba', 2)
    addItem(doc.inventory, 'peixe-lambari', 1)
    expect(cook(doc, 'peixe-frito', now)).toBeNull()
    expect(countOf(doc.inventory, 'peixe-lambari')).toBe(0)
    expect(countOf(doc.inventory, 'peixe-bagre')).toBe(1)
    delete doc.stove
    expect(cook(doc, 'peixe-frito', now)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(countOf(doc.inventory, 'peixe-dourado')).toBe(3)
    expect(countOf(doc.inventory, 'peixe-traira')).toBe(3)
  })

  it('mixes stars, using the fewest first, and is as good as the worst ingredient', () => {
    const { ingredients } = stoveRecipeFor('omelete-caipira')!
    const stock = [
      { itemId: 'cenoura', qty: 1, quality: 3 },
      { itemId: 'ovo', qty: 5, quality: 3 },
      { itemId: 'ovo', qty: 1, quality: 1 },
      { itemId: 'milho', qty: 1, quality: 2 },
    ]
    expect(panLoadOf(stock, ingredients)).toEqual({
      taken: [
        { itemId: 'milho', qty: 1, quality: 2 },
        { itemId: 'ovo', qty: 1, quality: 1 },
        { itemId: 'ovo', qty: 1, quality: 3 },
        { itemId: 'cenoura', qty: 1, quality: 3 },
      ],
      quality: 1,
    })
    expect(panLoadOf(stock.slice(0, 3), ingredients)).toBeNull()
  })

  it('changes nothing without the kitchen, an ingredient or the energy', () => {
    const refused = (doc: ReturnType<typeof farmer>, reason: string) => {
      const before = cloneDoc(doc)
      expect(cook(doc, 'peixe-frito', now)).toBe(reason)
      expect(doc).toEqual(before)
    }
    const old = stocked('peixe-frito')
    delete old.repairs.casa
    refused(old, FARM_REFUSAL.locked)
    const short = stocked('peixe-frito')
    short.inventory.pop()
    refused(short, FARM_REFUSAL.notEnoughItems)
    const tired = stocked('peixe-frito')
    tired.energy.current = cookingEnergyOf(stoveRecipeFor('peixe-frito')!) - 1
    refused(tired, FARM_REFUSAL.noEnergy)
  })

  it('keeps the dish on the stove, XP and all, while the Bolsa is full', () => {
    const doc = stocked('pamonha')
    expect(cook(doc, 'pamonha', now)).toBeNull()
    const ready = doc.stove!.readyAt
    while (doc.inventory.length < INVENTORY.bagSlots) addItem(doc.inventory, 'pedra', INVENTORY.stackMax)
    expect(takeFromStove(doc, ready)).toBe(FARM_REFUSAL.bagFull)
    expect(doc.progress.xp).toBe(0)
    doc.inventory.pop()
    expect(takeFromStove(doc, ready)).toBeNull()
    expect(countOf(doc.inventory, 'pamonha')).toBe(1)
  })

  it.each([
    ['broa-de-milho', 'pamonha'],
    ['pamonha', 'broa-de-milho'],
  ] as const)('makes who ate %s wait before %s', (first, second) => {
    const doc = farmer(16)
    addItem(doc.inventory, first, 1)
    addItem(doc.inventory, second, 1)
    doc.energy.current = 0
    expect(eatDish(doc, first, 0, now)).toBeNull()
    expect(doc.energy.current).toBe(dishOf(first)!.energy)
    const over = now + MEAL_WAIT_HOURS * HOUR_MS
    expect(eatDish(doc, second, 0, over - 1)).toBe(FARM_REFUSAL.satisfied)
    expect(countOf(doc.inventory, second)).toBe(1)
    doc.energy.current = 0
    doc.energy.updatedAt = over
    expect(eatDish(doc, second, 0, over)).toBeNull()
  })

  it('answers with the XP, for the screen to show', () => {
    const doc = stocked('sashimi')
    const ctx = { doc, now } as Parameters<typeof runFarmCommand>[0]
    expect(runFarmCommand(ctx, { type: 'cozinhar', product: 'sashimi' })).toEqual({ refusal: null })
    const later = { ...ctx, now: doc.stove!.readyAt }
    expect(runFarmCommand(later, { type: 'tirarDoFogao' }).xpGain).toEqual({ xp: 31, levelsGained: 0, level: 15 })
  })

  it('takes a dish by name from its owner, who must stand by the stove', () => {
    const kitchen = { pieces: [{ piece: 'fogao', position: { x: 7, y: 0.5 } }] } as unknown as GameMap
    const yard = { pieces: [{ piece: 'casa-pedra', position: { x: 7, y: 0.5 } }] } as unknown as GameMap
    expect(parsePlayerCommand({ type: 'cozinhar', product: 'broa-de-milho' })).toBeNull()
    for (const command of [{ type: 'cozinhar', product: 'pamonha' }, { type: 'tirarDoFogao' }] as const) {
      expect(parsePlayerCommand({ ...command, quality: 3 })).toEqual(command)
      expect(isVisitorCommand(command)).toBe(false)
      expect(checkPlace(kitchen, { x: 7, y: 2 }, command)).toBeNull()
      expect(checkPlace(kitchen, { x: 1.5, y: 2 }, command)).toBe('too-far')
      expect(checkPlace(yard, { x: 7, y: 2 }, command)).toBe('too-far')
    }
    const meal = { type: 'comerFornada', product: 'pamonha', quality: 0 } as const
    expect(parsePlayerCommand(meal)).toEqual(meal)
  })
})
