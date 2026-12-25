import { describe, expect, it } from 'vitest'
import { closeUpOf, closingUp } from './closeUp'

const same = (a: string, b: string) => a === b

describe('the grid closing up after a sale', () => {
  it('slides what comes from the same row and grows what comes from the next one', () => {
    const closeUp = closeUpOf(['a', 'b', 'c', 'd'], ['b', 'c', 'd'], same)!
    expect([0, 1, 2].map((i) => closingUp(closeUp, i, 3))).toEqual([
      { cells: 1, size: 1 },
      { cells: 1, size: 1 },
      { cells: 0, size: 0 },
    ])
    closeUp.share = 1
    expect(closingUp(closeUp, 2, 3)).toEqual({ cells: 0, size: 1 })
  })

  it('leaves two stacks alike in their own cells', () => {
    expect(closeUpOf(['a', 'a', 'b'], ['a', 'a', 'b'], same)).toBeUndefined()
    expect(closeUpOf(['a', 'a', 'b'], ['a', 'b'], same)?.from).toEqual([0, 2])
  })
})
