import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { dishOf, SATIETY, type DishId } from '../constants/dishes'
import { OVEN } from '../constants/oven'
import { STOVE } from '../constants/stove'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { FARM_REFUSAL } from '../farming/plots'
import { addItem, countOf } from '../inventory/inventory'
import { createPlayerDoc } from '../player/createPlayerDoc'
import type { PlayerDoc } from '../player/PlayerDoc'
import { eatDish, msUntilDishFits, satietyAt, satietyOf } from './meals'

const NOW = Date.UTC(2027, 0, 1, 15)
const DISHES = [...OVEN.recipes, ...STOVE.recipes]

/** Worn out, whenever they eat: only the belly may stop them. */
function eater(...dishes: DishId[]): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'bia',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sitio', biome: 'campo', world: { x: 2, y: 5 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
  doc.progress.level = 66
  doc.inventory = []
  for (const dish of dishes) addItem(doc.inventory, dish, 20)
  return doc
}
const eat = (doc: PlayerDoc, dish: DishId, now: number) => {
  Object.assign(doc.energy, { current: 0, updatedAt: now })
  return eatDish(doc, dish, 0, now)
}

describe('the belly (Lucas 2027-01-01)', () => {
  it('takes dishes of the oven and of the stove one after the other while they fit, then says how long until one does', () => {
    const doc = eater('moqueca', 'pamonha', 'broa-de-milho')
    expect(eat(doc, 'moqueca', NOW)).toBeNull()
    expect(eat(doc, 'pamonha', NOW)).toBeNull()
    expect(eat(doc, 'broa-de-milho', NOW)).toBeNull()
    const full = satietyOf('moqueca') + satietyOf('pamonha') + satietyOf('broa-de-milho')
    expect(satietyAt(doc, NOW)).toBe(full)

    const wait = msUntilDishFits(doc, 'pamonha', NOW)
    expect(wait).toBeGreaterThan(0)
    expect(eat(doc, 'pamonha', NOW + wait - 1)).toBe(FARM_REFUSAL.satisfied)
    expect(countOf(doc.inventory, 'pamonha')).toBe(19)
    expect(eat(doc, 'pamonha', NOW + wait)).toBeNull()
    expect(satietyAt(doc, NOW + wait)).toBeCloseTo(SATIETY.full)
  })

  it('empties evenly in four hours and never owes anything after that', () => {
    const doc = eater('sashimi')
    while (!eat(doc, 'sashimi', NOW));
    expect(satietyAt(doc, NOW)).toBe(SATIETY.full)
    expect(satietyAt(doc, NOW + 2 * HOUR_MS)).toBe(SATIETY.full / 2)
    expect(satietyAt(doc, NOW + 4 * HOUR_MS)).toBe(0)
    const late = NOW + 30 * HOUR_MS
    expect(eat(doc, 'sashimi', late)).toBeNull()
    expect(satietyAt(doc, late)).toBe(satietyOf('sashimi'))
  })

  it('gives more energy for the same belly the better the dish, and every dish leaves room for another', () => {
    const byEnergy = [...DISHES].sort((a, b) => a.energy - b.energy)
    const worth = byEnergy.map(({ product }) => dishOf(product)!.energy / satietyOf(product))
    expect(worth).toEqual([...worth].sort((a, b) => a - b))
    for (const { product } of DISHES) expect(satietyOf(product), product).toBeLessThanOrEqual(SATIETY.full / 2)
  })

  it('never gives an all-day eater more than sixty per cent of what rest gives', () => {
    const DAY = 16 * HOUR_MS
    for (const { product, energy } of DISHES) {
      const doc = eater(product)
      let gained = 0
      for (let t = 0; t < DAY; t += MINUTE_MS) if (!eat(doc, product, NOW + t)) gained += energy
      // Awake, half a point a minute, and the bar they woke up with.
      expect(gained / (doc.energy.max + DAY / MINUTE_MS / 2), product).toBeLessThan(0.6)
    }
  })
})
