import { describe, expect, it } from 'vitest'
import { ACTION } from '../constants/interaction'
import { canRunsDry } from './workBudget'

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
