import { cropById, type PlotView } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { canTakeFrom } from './theftRules'

const rabanete = cropById('rabanete')!
const ripe = rabanete.stages[rabanete.stages.length - 1]!

const room = (plot: Partial<PlotView>, robbable = true) => ({
  robbable,
  plots: new Map<string, PlotView>([
    ['2,3', { tilled: true, water: 0, cropId: rabanete.id, stage: ripe, spare: true, ...plot }],
  ]),
})

describe("the visitor's Pegar bubble (#191)", () => {
  it('shows on a ripe plot that can spare a unit, on a farm friends may take from', () => {
    expect(canTakeFrom(room({}), 2, 3)).toBe(true)
    expect(canTakeFrom(room({}), 2, 4)).toBe(false)
    expect(canTakeFrom(room({ stage: rabanete.stages[0]! }), 2, 3)).toBe(false)
    expect(canTakeFrom(room({ spare: false }), 2, 3)).toBe(false)
    expect(canTakeFrom(room({}, false), 2, 3)).toBe(false)
  })

  it('keeps the action available to explain the cooldown', () => {
    expect(canTakeFrom({ ...room({}, false), theftLimit: true }, 2, 3)).toBe(true)
  })
})
