import { cropById, type PlotView } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { sameTheftArea, canTakeFrom, theftLosses } from './theftRules'

const rabanete = cropById('rabanete')!
const ripe = rabanete.stages[rabanete.stages.length - 1]!

const room = (plot: Partial<PlotView>, robbable = true) => ({
  robbable,
  plots: new Map<string, PlotView>([
    ['2,3', { tilled: true, water: 0, cropId: rabanete.id, stage: ripe, spare: true, ...plot }],
  ]),
})

describe("the visitor's Pegar bubble (#191)", () => {
  it('shows on an eligible ripe plot, on a farm friends may take from', () => {
    expect(canTakeFrom(room({}), 2, 3)).toBe(true)
    expect(canTakeFrom(room({ cropId: 'alface', stage: cropById('alface')!.stages.at(-1)! }), 2, 3)).toBe(true)
    expect(canTakeFrom(room({}), 2, 4)).toBe(false)
    expect(canTakeFrom(room({ stage: rabanete.stages[0]! }), 2, 3)).toBe(false)
    expect(canTakeFrom(room({ spare: false }), 2, 3)).toBe(false)
  })

  it('keeps the action available on protected and capped farms to explain the refusal', () => {
    expect(canTakeFrom(room({}, false), 2, 3)).toBe(true)
    const capped = { ...room({}, false), theftLimit: true }
    expect(canTakeFrom(capped, 2, 3)).toBe(true)
    expect(canTakeFrom(room({ cropId: '' }, false), 2, 3)).toBe(false)
  })
})

it('skips attempt-only saves and keeps grouped losses when Danilo visits', () => {
  const attempt = { attempt: true as const, name: 'Lia', qty: 2 }
  const loss = { name: 'Lia', itemId: 'rabanete', qty: 2 }
  expect(theftLosses([attempt])).toEqual([])
  expect(theftLosses([attempt, loss])).toEqual([loss])
})

it('only shows theft effects in the same playable plot area', () => {
  expect(sameTheftArea('estufa', 'estufa')).toBe(true)
  expect(sameTheftArea('farm', 'farm')).toBe(true)
  expect(sameTheftArea('celeiro', 'celeiro')).toBe(true)
  expect(sameTheftArea('celeiro', 'galinheiro')).toBe(false)
  expect(sameTheftArea('farm', 'celeiro')).toBe(false)
  expect(sameTheftArea('galinheiro', 'galinheiro')).toBe(true)
  expect(sameTheftArea('galinheiro', 'farm')).toBe(false)
  expect(sameTheftArea('estufa', 'galinheiro')).toBe(false)
  expect(sameTheftArea('estufa', 'farm')).toBe(false)
  expect(sameTheftArea('farm', 'estufa')).toBe(false)
  expect(sameTheftArea('house', 'farm')).toBe(false)
  expect(sameTheftArea('house', 'house')).toBe(false)
  expect(sameTheftArea(null, 'farm')).toBe(false)
})
