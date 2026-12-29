import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { seededRandom } from '../fishing/rhythm'
import { ORDERS } from '../constants/orders'
import { HOUR_MS } from '../constants/time'
import type { Biome } from '../account/biomes'
import { addItem, totalOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { itemInfo } from '../items/catalogue'
import { CROPS } from '../items/crops'
import { CROP_ROLE } from '../items/types'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { dayIncomeAt } from '../progress/dayIncome'
import { levelSpan } from '../progress/level'
import {
  deliverOrder,
  drawOrders,
  earnsExtra,
  nextOrdersAt,
  ORDER_CROPS,
  ORDER_REFUSAL,
  orderBudget,
  orderDay,
  orderPay,
  rareSeedCrops,
  settleOrders,
} from './orders'

/** 04:30 Brasília on 2026-12-17 (07:30 UTC): still the board day before. */
const BEFORE_BELL = Date.UTC(2026, 11, 17, 7, 30)

function player(level: number, biome: Biome = 'rio') {
  const doc = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome, world: { x: 0, y: 0 } },
    spawn: { mapId: 'village', x: 10, y: 10 },
    now: BEFORE_BELL,
  })
  doc.progress.level = level
  return doc
}

/** Seeded dice (mulberry32), so every draw path is taken across seeds and a failure replays. */
function dice(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('the DAY of a Nível', () => {
  it('reads the measured points and holds flat past the ends', () => {
    expect(dayIncomeAt(1)).toBe(200)
    expect(dayIncomeAt(10)).toBeCloseTo(4_500)
    expect(dayIncomeAt(40)).toBe(200_000)
    expect(dayIncomeAt(11)).toBeGreaterThan(4_500)
    expect(dayIncomeAt(11)).toBeLessThan(12_000)
  })
})

describe('the village order board', () => {
  it('posts 3 orders a day, one per NPC, within a quarter of the DAY at every Nível', () => {
    for (const level of [1, 3, 8, 15, 24, 36]) {
      for (let seed = 1; seed <= 40; seed++) {
        const orders = drawOrders(player(level), dice(seed))
        expect(orders).toHaveLength(ORDERS.perDay)
        expect(new Set(orders.map((order) => order.npc)).size).toBe(orders.length)
        expect(new Set(orders.map((order) => order.itemId)).size).toBe(orders.length)
        const total = orders.reduce((sum, order) => sum + order.pay, 0)
        expect(total).toBeLessThanOrEqual(orderBudget(level))
        for (const order of orders) {
          expect(order.qty).toBeGreaterThan(0)
          expect(order.pay).toBe(Math.floor(ORDERS.payFactor * itemInfo(order.itemId)!.sellPrice * order.qty))
        }
      }
    }
  })

  it('asks only what the player can produce: crops of their Nível, and no fish on a farm without water', () => {
    for (let seed = 1; seed <= 60; seed++) {
      for (const order of drawOrders(player(5, 'campo'), dice(seed))) {
        const info = itemInfo(order.itemId)!
        expect(info.kind).not.toBe('fish')
        if (info.kind === 'crop') expect(CROPS.find(({ id }) => id === info.id)!.unlockLevel).toBeLessThanOrEqual(5)
      }
    }
  })

  it("asks for fish of the farm's own water only once the Nível opens it (#404)", () => {
    const fishOrdered = (level: number, biome: Biome) => {
      const doc = player(level, biome)
      doc.tools.tiers.vara = 1
      return Array.from({ length: 80 }, (_, i) => drawOrders(doc, dice(i + 1))).some((orders) =>
        orders.some((order) => itemInfo(order.itemId)!.kind === 'fish'),
      )
    }
    expect(fishOrdered(5, 'serra')).toBe(false)
    expect(fishOrdered(24, 'serra')).toBe(false)
    expect(fishOrdered(11, 'mata')).toBe(false)
    expect(fishOrdered(12, 'mata')).toBe(false)
    expect(fishOrdered(12, 'rio')).toBe(true)
  })

  it.each([
    [false, false, ['lambari', 'tilapia']],
    [true, true, ['bagre', 'piau']],
  ] as const)('draws fish orders available now at home, night=%s rain=%s', (night, rain, ids) => {
    const doc = player(12)
    const fish = Array.from({ length: 80 }, (_, i) => drawOrders(doc, dice(i + 1), night, rain))
      .flat()
      .filter((o) => o.itemId.startsWith('peixe-'))
    expect(fish.length).toBeGreaterThan(0)
    for (const order of fish) expect(ids).toContain(order.itemId.slice(6))
  })

  it('leaves rare fish and higher rod groups off the board', () => {
    const doc = player(22)
    expect(drawOrders(doc, seededRandom(7), false, true).map((o) => o.itemId)).not.toContain('peixe-jau')
    for (let tier = 0; tier < 3; tier++) {
      doc.tools.tiers.vara = tier
      for (let seed = 1; seed <= 120; seed++) {
        const orders = drawOrders(doc, seededRandom(seed), false, true)
        for (const o of orders)
          if (o.itemId.startsWith('peixe-'))
            expect(['peixe-canivete', 'peixe-curimba', ...(tier ? ['peixe-dourado'] : [])]).toContain(o.itemId)
      }
    }
  })

  it.each(['rio', 'mata', 'serra', 'campo'] as const)(
    'finds three villagers with something to ask on %s farms at any Nível',
    (biome) => {
      for (const level of [1, 12, 22, 36]) {
        const doc = player(level, biome)
        for (let seed = 1; seed <= 100; seed++) {
          const orders = drawOrders(doc, seededRandom(seed), false, true)
          expect(orders).toHaveLength(ORDERS.perDay)
          expect(new Set(orders.map((o) => o.itemId)).size).toBe(orders.length)
        }
      }
    },
  )

  it('has Dona Cida ask the ores a player can dig, among stone and wood, within the day (Lucas 2026-12-27)', () => {
    const cidaAsks = (level: number, tier: number, deepest: number, opened = true) => {
      const doc = player(level)
      doc.mineOpenedAt = opened ? BEFORE_BELL : null
      doc.tools.tiers.picareta = tier
      doc.mine.deepest = deepest
      const asked = new Set<string>()
      for (let seed = 1; seed <= 200; seed++) {
        const orders = drawOrders(doc, dice(seed))
        expect(orders.reduce((sum, order) => sum + order.pay, 0)).toBeLessThanOrEqual(orderBudget(level))
        for (const { npc, itemId, qty } of orders) {
          if (npc !== 'cida') expect(itemInfo(itemId)!.kind).not.toBe('ore')
          else asked.add(itemId)
          if (itemId === 'minerio-ouro') expect(qty).toBeLessThanOrEqual(ORDERS.maxOre.gold)
        }
      }
      return [...asked].sort()
    }
    expect(cidaAsks(30, 2, 15, false)).toEqual(['lenha', 'pedra'])
    expect(cidaAsks(6, 0, 15)).toEqual(['lenha', 'minerio-cobre', 'pedra'])
    // Silver shows up too thinly on the first floors to be asked.
    expect(cidaAsks(12, 1, 5)).toEqual(['lenha', 'minerio-cobre', 'pedra'])
    expect(cidaAsks(12, 1, 11)).toEqual(['lenha', 'minerio-cobre', 'minerio-prata', 'pedra'])
    expect(cidaAsks(41, 3, 30)).toEqual(['lenha', 'minerio-cobre', 'minerio-ouro', 'minerio-prata', 'pedra'])
  })

  it('asks each villager their own things, only once the player can get them (Lucas 2026-12-29)', () => {
    const asks = (npc: string, level: number, biome: Biome = 'campo', gathered: Record<number, number> = {}) => {
      const doc = player(level, biome)
      doc.brejoGathered = gathered
      const asked = Array.from({ length: 400 }, (_, seed) => drawOrders(doc, dice(seed))).flat()
      return [...new Set(asked.filter((order) => order.npc === npc).map((order) => order.itemId))].sort()
    }
    expect(asks('guilherme', 1)).toEqual(['capim'])
    expect(asks('guilherme', 7)).toEqual(expect.arrayContaining(['capim', 'cenoura']))
    expect(asks('guilherme', 6)).not.toContain('cenoura')
    expect(asks('wilso', 2)).toEqual([])
    expect(asks('wilso', 3)).toEqual(['manjericao'])
    expect(asks('wilso', 1, 'mata')).toEqual(['cogumelo'])
    expect(asks('ana', 12)).toEqual([])
    expect(asks('ana', 13)).toEqual(['milho'])
    // The Brejo's finds only for who picked that one there: 0 is the tabôa, 3 the flor de aguapé.
    expect(asks('ana', 13, 'campo', { 0: 1 })).toEqual(['milho', 'taboa'])
    expect(asks('wilso', 3, 'campo', { 0: 1 })).toEqual(['manjericao'])
    expect(asks('wilso', 3, 'campo', { 3: 1 })).toEqual(['aguape', 'manjericao'])
  })

  it('names real crops', () => {
    for (const id of Object.values(ORDER_CROPS).flat()) expect(CROPS.map((crop) => crop.id)).toContain(id)
  })

  it('caps the units: variety, not volume', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const order of drawOrders(player(36), dice(seed))) {
        expect(order.qty).toBeLessThanOrEqual(ORDERS.maxMaterials)
      }
    }
  })

  it('turns at 05:00 Brasília: the same orders until then, new ones after', () => {
    const doc = player(10)
    expect(settleOrders(doc, BEFORE_BELL, dice(3))).toBe(true)
    const first = doc.orders.list
    expect(settleOrders(doc, BEFORE_BELL + 20 * 60_000, dice(9))).toBe(false)
    expect(doc.orders.list).toBe(first)
    const afterBell = BEFORE_BELL + HOUR_MS
    expect(orderDay(afterBell)).toBe(orderDay(BEFORE_BELL) + 1)
    expect(settleOrders(doc, afterBell, dice(9))).toBe(true)
    expect(doc.orders.day).toBe(orderDay(afterBell))
    // The board says when: the last moment of a day is right before `nextOrdersAt`.
    const turn = nextOrdersAt(BEFORE_BELL)
    expect([orderDay(turn - 1), orderDay(turn)]).toEqual([orderDay(BEFORE_BELL), orderDay(afterBell)])
  })

  it('delivers at any hour once: the fewest stars leave the Bolsa first and the pay lands in the purse', () => {
    const doc = player(10)
    doc.orders = {
      day: orderDay(BEFORE_BELL),
      list: [{ npc: 'cida', itemId: 'pedra', qty: 5, pay: 0, done: false, extra: null }],
    }
    doc.orders.list[0]!.pay = orderPay('pedra', 5)
    addItem(doc.inventory, 'pedra', 3, 0)
    expect(deliverOrder(doc, 0, BEFORE_BELL)).toBe(ORDER_REFUSAL.notEnough)
    addItem(doc.inventory, 'pedra', 4, 2)
    const reis = doc.wallet.reis
    expect(deliverOrder(doc, 0, BEFORE_BELL)).toMatchObject({ reis: orderPay('pedra', 5) })
    expect(doc.wallet.reis).toBe(reis + orderPay('pedra', 5))
    expect(totalOf(doc.inventory, 'pedra')).toBe(2)
    expect(doc.inventory.find((stack) => stack.itemId === 'pedra')?.quality).toBe(2)
    expect(deliverOrder(doc, 0, BEFORE_BELL)).toBe(ORDER_REFUSAL.delivered)
    expect(deliverOrder(doc, 1, BEFORE_BELL)).toBe(ORDER_REFUSAL.noOrder)
  })

  it('keeps an order open when its seed would not fit once its items leave the Bolsa (#410)', () => {
    const doc = player(10)
    doc.orders = {
      day: orderDay(BEFORE_BELL),
      list: [{ npc: 'cida', itemId: 'pedra', qty: 5, pay: 100, done: false, extra: 'semente-cenoura' }],
    }
    addItem(doc.inventory, 'pedra', 6)
    fillBag(doc)
    const reis = doc.wallet.reis
    expect(deliverOrder(doc, 0, BEFORE_BELL)).toBe(ORDER_REFUSAL.bagFull)
    expect(doc.wallet.reis).toBe(reis)
    expect(totalOf(doc.inventory, 'pedra')).toBe(6)
    // All of the stone leaving frees its slot for the seed.
    doc.orders.list[0]!.qty = 6
    expect(deliverOrder(doc, 0, BEFORE_BELL)).toMatchObject({ reis: 100 })
    expect(totalOf(doc.inventory, 'semente-cenoura')).toBe(ORDERS.extraSeedQty)
  })

  it('gives one rare seed besides the pay for wood, stone, ore and fish orders, never for crops (#196)', () => {
    // Seeds with a role are cheaper: they would shrink the gift (#324).
    expect(rareSeedCrops(99).every((crop) => crop.role === CROP_ROLE.steady)).toBe(true)
    expect(['lenha', 'pedra', 'minerio-cobre'].every(earnsExtra)).toBe(true)
    expect(earnsExtra('tomate')).toBe(false)
    for (let seed = 1; seed <= 60; seed++) {
      const level = 6 + (seed % 25)
      const rare = new Set(rareSeedCrops(level).map((crop) => crop.seedId))
      for (const order of drawOrders(player(level), dice(seed))) {
        if (!earnsExtra(order.itemId) || rare.size === 0) expect(order.extra).toBeNull()
        else expect(rare.has(order.extra ?? '')).toBe(true)
      }
    }
    const doc = player(12)
    const order = {
      npc: 'cida',
      itemId: 'lenha',
      qty: 2,
      pay: orderPay('lenha', 2),
      done: false,
      extra: 'semente-cenoura',
    }
    doc.orders = { day: orderDay(BEFORE_BELL), list: [order] }
    addItem(doc.inventory, 'lenha', 2)
    const reis = doc.wallet.reis
    expect(deliverOrder(doc, 0, BEFORE_BELL)).toMatchObject({ reis: order.pay })
    expect(doc.wallet.reis).toBe(reis + order.pay)
    expect(totalOf(doc.inventory, 'semente-cenoura')).toBe(ORDERS.extraSeedQty)
  })

  it("gives a small share of the player's Nível as XP, once, and may raise it", () => {
    const doc = player(10)
    const order = { npc: 'cida', itemId: 'pedra', qty: 1, pay: 10, done: false, extra: null }
    doc.orders = { day: orderDay(BEFORE_BELL), list: [{ ...order }, { ...order }] }
    addItem(doc.inventory, 'pedra', 2)
    const xp = Math.round(levelSpan(10) * ORDERS.xpLevelShare)
    expect(deliverOrder(doc, 0, BEFORE_BELL)).toMatchObject({ xpGain: { xp, levelsGained: 0, level: 10 } })
    deliverOrder(doc, 0, BEFORE_BELL)
    expect(doc.progress).toMatchObject({ level: 10, xp })

    doc.progress.xp = levelSpan(10) - 1
    expect(deliverOrder(doc, 1, BEFORE_BELL)).toMatchObject({ xpGain: { xp, levelsGained: 1, level: 11 } })
    expect(doc.progress).toMatchObject({ level: 11, xp: xp - 1 })
  })
})
