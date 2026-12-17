import { describe, expect, it } from 'vitest'
import { ACTION } from '../constants/interaction'
import { canRunsDry, newAreaPlots } from './workBudget'

describe('canRunsDry', () => {
  it('counts the waterings already waiting against the charges left', () => {
    const water = { action: ACTION.water }
    expect(canRunsDry(2, water, [water])).toBe(false)
    expect(canRunsDry(2, water, [water, water])).toBe(true)
  })

  it('ignores work that takes no water', () => {
    expect(canRunsDry(0, { action: ACTION.till }, [])).toBe(false)
    expect(canRunsDry(1, { action: ACTION.water }, [{ action: ACTION.till }, { action: ACTION.plant }])).toBe(false)
  })
})

describe('newAreaPlots (#401)', () => {
  const line = [
    { u: 3, v: 3 },
    { u: 2, v: 3 },
    { u: 4, v: 3 },
  ]

  it('never pays a plot an earlier mark covers (a drag of areas)', () => {
    expect(newAreaPlots(line, [{ u: 2, v: 3 }], Number.POSITIVE_INFINITY)).toEqual([
      { u: 3, v: 3 },
      { u: 4, v: 3 },
    ])
    expect(newAreaPlots(line, line, Number.POSITIVE_INFINITY)).toEqual([])
  })

  it('stops where the can runs dry, centre first', () => {
    expect(newAreaPlots(line, [], 1)).toEqual([{ u: 3, v: 3 }])
    expect(newAreaPlots(line, [], 0)).toEqual([])
  })
})
