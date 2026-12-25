import { describe, expect, it } from 'vitest'
import { TREE_SEED, type PlayerDoc } from '@ff2/shared'
import { ACTION } from '../constants/interaction'
import { isSpent } from './heldSpent'

const SEED = 'semente-rabanete'
const stack = { itemId: SEED, quality: 0 as const, qty: 1 }

function docWith(seeds: number, canCharges: number) {
  const tools = { canCharges } as PlayerDoc['tools']
  return { inventory: seeds > 0 ? [{ ...stack, qty: seeds }] : [], tools }
}

describe('isSpent', () => {
  it('seeds are spent once the bag holds none of that kind', () => {
    const held = { action: ACTION.plant, seedId: SEED }
    expect(isSpent(held, docWith(1, 0))).toBe(false)
    expect(isSpent(held, docWith(0, 10))).toBe(true)
    expect(isSpent({ action: ACTION.plantTree, seedId: TREE_SEED.id }, docWith(5, 10))).toBe(true)
  })

  it('the can is spent when dry, and the hoe never is', () => {
    expect(isSpent({ action: ACTION.water }, docWith(0, 1))).toBe(false)
    expect(isSpent({ action: ACTION.water }, docWith(5, 0))).toBe(true)
    expect(isSpent({ action: ACTION.till }, docWith(0, 0))).toBe(false)
  })
})
