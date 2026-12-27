import { CROPS, TREE_SEED, type ItemStack } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { RecentSeeds } from './RecentSeeds'
import { bagSeeds, onlySeed, plantCount, seedArcPages, seedBubbleOptions, treeSeedOptions } from './seedBag'

const seed = (i: number, qty: number, quality: ItemStack['quality'] = 0): ItemStack => ({
  itemId: CROPS[i]!.seedId,
  quality,
  qty,
})

describe('bagSeeds', () => {
  it('counts kinds, not units, newest crop first', () => {
    const seeds = bagSeeds([seed(0, 20), seed(1, 5)])
    expect(seeds.map((s) => s.seedId)).toEqual([CROPS[1]!.seedId, CROPS[0]!.seedId])
    expect(seeds.map((s) => s.count)).toEqual([5, 20])
  })

  it('leaves out empty stacks, seeds with stars and items that are not seeds', () => {
    const notSeed: ItemStack = { itemId: CROPS[2]!.id, quality: 0, qty: 3 }
    expect(bagSeeds([seed(0, 0), seed(1, 4, 1), notSeed])).toEqual([])
  })

  it('counts every kind, past the arc of five', () => {
    expect(bagSeeds(Array.from({ length: 7 }, (_, i) => seed(i, 1)))).toHaveLength(7)
  })
})

describe('onlySeed', () => {
  it('is the seed of a bag with one kind, and nothing with none or a choice to make', () => {
    expect(onlySeed([seed(0, 7), seed(0, 3)])).toEqual({ seedId: CROPS[0]!.seedId, count: 10 })
    expect(onlySeed([])).toBeUndefined()
    expect(onlySeed([seed(0, 7), seed(1, 1)])).toBeUndefined()
  })
})

describe('plantCount', () => {
  it('is always a number of seeds: of the only kind, 0 with none, nothing with several kinds', () => {
    const treeSeed: ItemStack = { itemId: TREE_SEED.id, quality: 0, qty: 3 }
    expect(plantCount([seed(0, 7), treeSeed])).toBe(7)
    expect(plantCount([treeSeed])).toBe(0)
    expect(plantCount([seed(0, 7), seed(1, 1)])).toBeUndefined()
  })
})

describe('seedBubbleOptions', () => {
  it('marks seeds above the player level with a padlock while keeping count visible (#636)', () => {
    const inventory: ItemStack[] = [
      { itemId: 'semente-rabanete', quality: 0, qty: 3 },
      { itemId: 'semente-melancia', quality: 0, qty: 2 },
      { itemId: 'semente-cenoura', quality: 0, qty: 1 },
    ]
    const atLevel4 = seedBubbleOptions(inventory, 4)
    expect(atLevel4).toEqual([
      {
        action: 'plant',
        iconId: 'semente-cenoura',
        seedId: 'semente-cenoura',
        count: 1,
        locked: true,
        empty: true,
      },
      {
        action: 'plant',
        iconId: 'semente-melancia',
        seedId: 'semente-melancia',
        count: 2,
        locked: true,
        empty: true,
      },
      {
        action: 'plant',
        iconId: 'semente-rabanete',
        seedId: 'semente-rabanete',
        count: 3,
      },
    ])

    const atLevel5 = seedBubbleOptions(inventory, 5)
    expect(atLevel5.find((o) => o.seedId === 'semente-melancia')).toEqual({
      action: 'plant',
      iconId: 'semente-melancia',
      seedId: 'semente-melancia',
      count: 2,
    })
    expect(atLevel5.find((o) => o.seedId === 'semente-cenoura')).toEqual({
      action: 'plant',
      iconId: 'semente-cenoura',
      seedId: 'semente-cenoura',
      count: 1,
      locked: true,
      empty: true,
    })
  })
})

describe('the seeds Plantar offers first', () => {
  const kinds = [0, 1, 2, 3, 4, 5, 6]
  const bag = kinds.map((i) => seed(i, 1))
  const ids = (indexes: number[]) => indexes.map((i) => CROPS[i]!.seedId)
  const standing = (i: number, plantedAt: number) => ({
    tilled: true,
    wetUntil: 0,
    crop: { cropId: CROPS[i]!.id, plantedAt, grownMs: 0, checkedAt: plantedAt },
  })

  it('shows the last planted, then the newest crops, and skips what the bag no longer holds', () => {
    const recent = new RecentSeeds()
    for (const seedId of ids([1, 0, 1, 8])) recent.note(seedId)
    const options = seedBubbleOptions(bag, 99, recent.lastFirst({ tiles: {} }))
    expect(options.map((option) => option.seedId)).toEqual(ids([1, 0, 6, 5, 4, 3, 2]))
  })

  it('turns to a next page only when the seeds do not all fit, the turning bubble always in the last place', () => {
    const seeds = (kinds: number) => seedBubbleOptions(bag.slice(0, kinds), 99)
    expect(seedArcPages(seeds(6))).toEqual([seeds(6)])
    const pages = seedArcPages(seeds(7))
    expect(pages.map((page) => page.map(({ action, blank }) => (blank ? '-' : action)))).toEqual([
      ['plant', 'plant', 'plant', 'plant', 'plant', 'more-seeds'],
      ['plant', 'plant', '-', '-', '-', 'more-seeds'],
    ])
    expect(pages.flat().flatMap(({ seedId }) => seedId ?? [])).toEqual(seeds(7).map(({ seedId }) => seedId))
  })

  it('goes by what stands in the ground when the game has just opened', () => {
    const doc = { tiles: { a: standing(2, 100), b: standing(0, 300) }, estufa: { c: standing(3, 200) } }
    expect(new RecentSeeds().lastFirst(doc)).toEqual(ids([0, 3, 2]))
  })
})

describe("the Morro's Plantar", () => {
  it('offers a bubble for each kind of tree seed in the bag, the common one first', () => {
    const inventory = [
      { itemId: 'semente-pinheiro', quality: 0 as const, qty: 4 },
      { itemId: 'semente-arvore-grande', quality: 0 as const, qty: 2 },
      { itemId: 'semente-rabanete', quality: 0 as const, qty: 3 },
      { itemId: 'semente-arvore', quality: 0 as const, qty: 1 },
    ]
    expect(treeSeedOptions(inventory).map(({ seedId, count }) => [seedId, count])).toEqual([
      ['semente-arvore', 1],
      ['semente-arvore-grande', 2],
      ['semente-pinheiro', 4],
    ])
  })
})
