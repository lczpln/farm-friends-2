import { cropById, THEFT, THEFT_REFUSAL, vec2, type PlotView, type Vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { canTakeFrom, holdsForAll, sameTheftArea, slideIntoView, stepBackFrom, theftLosses } from './theftRules'

const rabanete = cropById('rabanete')!
const ripe = rabanete.stages[rabanete.stages.length - 1]!

const room = (plot: Partial<PlotView>, robbable = true) => ({
  robbable,
  plots: new Map<string, PlotView>([
    ['2,3', { tilled: true, water: 0, cropId: rabanete.id, stage: ripe, spare: true, lucky: false, ...plot }],
  ]),
})

describe('slideIntoView', () => {
  it('leaves alone what shows whole and slides in what the edge cuts', () => {
    expect(slideIntoView(100, 30, 0, 200)).toBe(100)
    expect(slideIntoView(10, 30, 0, 200)).toBe(30)
    expect(slideIntoView(195, 30, 0, 200)).toBe(170)
  })

  it('goes off the screen with what it belongs to', () => {
    expect(slideIntoView(-80, 30, 0, 200)).toBe(-50)
    expect(slideIntoView(280, 30, 0, 200)).toBe(250)
  })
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

it('tells what one plant refuses from what ends the thefts of the day', () => {
  const { notRipe, nothingToSpare, emptyNest, noMilk, busy, caught, farmLimit, bagFull } = THEFT_REFUSAL
  expect([notRipe, nothingToSpare, emptyNest, noMilk, busy].some(holdsForAll)).toBe(false)
  expect([caught, farmLimit, bagFull].every(holdsForAll)).toBe(true)
})

it('steps straight back from what a thief lets go of, aside when there is no room, and enough to break the bar', () => {
  const at = vec2(5, 5)
  const loot = vec2(4, 5)
  const straight = stepBackFrom(at, loot, () => true)!
  expect(straight.y).toBeCloseTo(at.y)
  expect(straight.x - at.x).toBeGreaterThan(THEFT.stillTiles)

  const wall = (to: Vec2) => to.x < at.x + 0.05
  const aside = stepBackFrom(at, loot, wall)!
  expect(aside.x).toBeGreaterThan(at.x - 0.05)
  expect(Math.abs(aside.y - at.y)).toBeGreaterThan(THEFT.stillTiles)
  expect(stepBackFrom(at, loot, () => false)).toBeUndefined()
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
