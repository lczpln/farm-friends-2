import { CROPS, type ItemStack } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { bagSeeds } from './seedBag'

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
